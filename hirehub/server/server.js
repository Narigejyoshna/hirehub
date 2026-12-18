import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { User, Job, Application, STATUSES } from "./models.js";

const app = express();
app.use(express.json()); // read JSON request bodies

// ---------- Resume files (saved on disk with random names) ----------
const UPLOADS = fileURLToPath(new URL("./uploads/", import.meta.url));
fs.mkdirSync(UPLOADS, { recursive: true });
const filePath = (name) => path.join(UPLOADS, path.basename(name));
const removeFile = (name) => name && fs.promises.rm(filePath(name), { force: true });
const fail = (status, message) => Object.assign(new Error(message), { status });
const originalName = (file) => Buffer.from(file.originalname, "latin1").toString("utf8");

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (req, file, cb) =>
      cb(null, crypto.randomBytes(16).toString("hex") + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) =>
    [".pdf", ".doc", ".docx"].includes(path.extname(file.originalname).toLowerCase())
      ? cb(null, true)
      : cb(fail(400, "Resume must be a PDF, DOC or DOCX file")),
});

// Check the first bytes so a renamed .exe cannot pass as a resume
async function checkResume(file) {
  const handle = await fs.promises.open(file.path);
  const buf = Buffer.alloc(4);
  await handle.read(buf, 0, 4, 0);
  await handle.close();
  const head = buf.toString("hex");
  const ok = { ".pdf": head === "25504446", ".docx": head.startsWith("504b"), ".doc": head === "d0cf11e0" };
  if (!ok[path.extname(file.path)]) {
    await removeFile(file.filename);
    throw fail(400, "That file does not look like a real PDF, DOC or DOCX");
  }
}

// ---------- Register and login ----------
// The token carries the user's id and role (company or seeker)
const session = (user) => ({
  name: user.name,
  role: user.role,
  token: jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" }),
});

app.post("/api/register", async (req, res) => {
  const { name, email, password, role, companyName } = req.body || {};
  if (!name || !email || !password || String(password).length < 6)
    return res.status(400).json({ message: "Enter name, email and a password of 6+ characters" });
  if (!["company", "seeker"].includes(role))
    return res.status(400).json({ message: "Choose an account type" });
  if (role === "company" && !String(companyName || "").trim())
    return res.status(400).json({ message: "Enter your company name" });
  if (await User.findOne({ email: String(email).trim().toLowerCase() }))
    return res.status(400).json({ message: "This email is already registered" });
  const hash = await bcrypt.hash(String(password), 10);
  const user = await User.create({
    name, email, password: hash, role,
    companyName: role === "company" ? companyName : "",
  });
  res.status(201).json(session(user));
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: String(email).trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(String(password), user.password)))
    return res.status(401).json({ message: "Wrong email or password" });
  res.json(session(user));
});

// ---------- Access control ----------
function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    const data = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = data.id;
    req.role = data.role;
    next();
  } catch {
    res.status(401).json({ message: "Please log in again" });
  }
}

// allow("company") lets only company accounts through
const allow = (role) => (req, res, next) =>
  req.role === role ? next() : res.status(403).json({ message: "Not allowed for your account type" });

const company = [auth, allow("company")];
const seeker = [auth, allow("seeker")];

// ---------- Company: job listings ----------
const jobFields = (b = {}) => ({
  title: b.title, location: b.location, type: b.type, salary: b.salary, description: b.description,
});

app.get("/api/company/jobs", ...company, async (req, res) => {
  const jobs = await Job.find({ company: req.userId }).sort({ _id: -1 });
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) } } },
    { $group: { _id: "$job", total: { $sum: 1 }, fresh: { $sum: { $cond: [{ $eq: ["$status", "applied"] }, 1, 0] } } } },
  ]);
  const byJob = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(jobs.map((j) => ({
    ...j.toObject(),
    applicants: byJob[j._id]?.total || 0,
    newApplicants: byJob[j._id]?.fresh || 0,
  })));
});

app.post("/api/company/jobs", ...company, async (req, res) => {
  const fields = jobFields(req.body);
  if (!String(fields.title || "").trim() || !String(fields.description || "").trim())
    return res.status(400).json({ message: "Enter a job title and description" });
  const me = await User.findById(req.userId);
  res.status(201).json(await Job.create({ ...fields, company: req.userId, companyName: me.companyName }));
});

app.put("/api/company/jobs/:id", ...company, async (req, res) => {
  const job = await Job.findOneAndUpdate(
    { _id: req.params.id, company: req.userId }, // a company can only edit its own jobs
    { ...jobFields(req.body), status: req.body?.status }, // missing fields are left unchanged
    { new: true, runValidators: true }
  );
  if (!job) return res.status(404).json({ message: "Job not found" });
  res.json(job);
});

app.delete("/api/company/jobs/:id", ...company, async (req, res) => {
  const job = await Job.findOneAndDelete({ _id: req.params.id, company: req.userId });
  if (job) {
    const apps = await Application.find({ job: job._id });
    await Promise.all(apps.map((a) => removeFile(a.resume?.file)));
    await Application.deleteMany({ job: job._id });
  }
  res.status(204).end();
});

// ---------- Company: applicants ----------
app.get("/api/company/jobs/:id/applicants", ...company, async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, company: req.userId });
  if (!job) return res.status(404).json({ message: "Job not found" });
  res.json(await Application.find({ job: job._id }).populate("seeker", "name email").sort({ _id: -1 }));
});

app.put("/api/company/applications/:id/status", ...company, async (req, res) => {
  const { status } = req.body || {};
  if (!STATUSES.includes(status)) return res.status(400).json({ message: "Invalid status" });
  const application = await Application.findById(req.params.id).populate("job", "company");
  if (!application || String(application.job?.company) !== req.userId)
    return res.status(404).json({ message: "Application not found" });
  application.status = status;
  await application.save();
  res.json({ _id: application._id, status });
});

// Resume of one application: the applicant or the company that owns the job
app.get("/api/applications/:id/resume", auth, async (req, res) => {
  const application = await Application.findById(req.params.id).populate("job", "company");
  const allowed = application && (
    String(application.seeker) === req.userId || String(application.job?.company) === req.userId
  );
  if (!allowed || !application.resume?.file) return res.status(404).json({ message: "Resume not found" });
  res.download(filePath(application.resume.file), application.resume.originalName, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: "Resume file is missing" });
  });
});

// ---------- Seeker: my resume ----------
app.get("/api/resume", ...seeker, async (req, res) => {
  const me = await User.findById(req.userId);
  res.json(me.resume?.file ? { originalName: me.resume.originalName, uploadedAt: me.resume.uploadedAt } : null);
});

app.put("/api/resume", ...seeker, upload.single("resume"), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Choose a resume file" });
  await checkResume(req.file);
  const me = await User.findById(req.userId);
  await removeFile(me.resume?.file); // old applications keep their own copy
  me.resume = { file: req.file.filename, originalName: originalName(req.file), uploadedAt: new Date() };
  await me.save();
  res.json({ originalName: me.resume.originalName, uploadedAt: me.resume.uploadedAt });
});

app.get("/api/resume/file", ...seeker, async (req, res) => {
  const me = await User.findById(req.userId);
  if (!me.resume?.file) return res.status(404).json({ message: "No resume uploaded yet" });
  res.download(filePath(me.resume.file), me.resume.originalName, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: "Resume file is missing" });
  });
});

app.delete("/api/resume", ...seeker, async (req, res) => {
  const me = await User.findById(req.userId);
  await removeFile(me.resume?.file);
  me.resume = undefined;
  await me.save();
  res.status(204).end();
});

// ---------- Seeker: browse and apply ----------
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

app.get("/api/jobs", ...seeker, async (req, res) => {
  const { q, type } = req.query;
  const filter = { status: "open" };
  if (type) filter.type = String(type);
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), "i");
    filter.$or = [{ title: rx }, { companyName: rx }, { location: rx }];
  }
  const jobs = await Job.find(filter).sort({ _id: -1 }).limit(100);
  const mine = await Application.find({ seeker: req.userId, job: { $in: jobs.map((j) => j._id) } });
  const applied = new Set(mine.map((a) => String(a.job)));
  res.json(jobs.map((j) => ({ ...j.toObject(), applied: applied.has(String(j._id)) })));
});

app.post("/api/jobs/:id/apply", ...seeker, async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, status: "open" });
  if (!job) return res.status(404).json({ message: "This job is no longer open" });
  const me = await User.findById(req.userId);
  if (!me.resume?.file) return res.status(400).json({ message: "Upload your resume before applying" });
  if (await Application.findOne({ job: job._id, seeker: req.userId }))
    return res.status(400).json({ message: "You already applied to this job" });

  // Give the application its own copy of the resume
  const copy = crypto.randomBytes(16).toString("hex") + path.extname(me.resume.file);
  await fs.promises.copyFile(filePath(me.resume.file), filePath(copy));
  try {
    const application = await Application.create({
      job: job._id, seeker: req.userId,
      coverNote: String(req.body?.coverNote || "").slice(0, 2000),
      resume: { file: copy, originalName: me.resume.originalName },
    });
    res.status(201).json(application);
  } catch (err) {
    await removeFile(copy);
    throw err;
  }
});

app.get("/api/my-applications", ...seeker, async (req, res) => {
  res.json(
    await Application.find({ seeker: req.userId })
      .populate("job", "title companyName location type status")
      .sort({ _id: -1 })
  );
});

app.delete("/api/my-applications/:id", ...seeker, async (req, res) => {
  const application = await Application.findOneAndDelete({ _id: req.params.id, seeker: req.userId });
  await removeFile(application?.resume?.file);
  res.status(204).end();
});

// Any error thrown above ends up here
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "Resume must be 5 MB or smaller" : "Upload failed";
    return res.status(400).json({ message });
  }
  if (err.status) return res.status(err.status).json({ message: err.message });
  const bad = ["ValidationError", "CastError"].includes(err.name) || err.code === 11000;
  if (!bad) console.error(err);
  res.status(bad ? 400 : 500).json({ message: bad ? "Invalid input" : "Server error" });
});

await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
