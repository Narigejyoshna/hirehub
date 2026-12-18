import mongoose from "mongoose";
const { Schema } = mongoose;

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Remote"];
export const STATUSES = ["applied", "shortlisted", "rejected", "hired"];

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true }, // stored as a hash, never plain text
  role: { type: String, enum: ["company", "seeker"], required: true },
  companyName: { type: String, trim: true, default: "" }, // companies only
  resume: { file: String, originalName: String, uploadedAt: Date }, // job seekers only
});

const jobSchema = new Schema(
  {
    company: { type: Schema.Types.ObjectId, ref: "User", required: true },
    companyName: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: "" },
    type: { type: String, enum: JOB_TYPES, default: "Full-time" },
    salary: { type: String, trim: true, default: "" },
    description: { type: String, required: true, trim: true },
    status: { type: String, enum: ["open", "closed"], default: "open" },
  },
  { timestamps: true }
);

const applicationSchema = new Schema(
  {
    job: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    seeker: { type: Schema.Types.ObjectId, ref: "User", required: true },
    coverNote: { type: String, trim: true, default: "" },
    resume: { file: String, originalName: String }, // a private copy made at apply time
    status: { type: String, enum: STATUSES, default: "applied" },
  },
  { timestamps: true }
);
applicationSchema.index({ job: 1, seeker: 1 }, { unique: true }); // one application per job

export const User = mongoose.model("User", userSchema);
export const Job = mongoose.model("Job", jobSchema);
export const Application = mongoose.model("Application", applicationSchema);
