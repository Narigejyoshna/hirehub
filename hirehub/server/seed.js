// Optional: adds a demo company, a demo job seeker and a few jobs.
// Run with:  npm run seed      (logins: acme@demo.com / sam@demo.com, password demo123)
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User, Job } from "./models.js";

await mongoose.connect(process.env.MONGO_URI);
if (await User.findOne({ email: "acme@demo.com" })) {
  console.log("Demo data already exists");
} else {
  const password = await bcrypt.hash("demo123", 10);
  const acme = await User.create({ name: "Asha Rao", email: "acme@demo.com", password, role: "company", companyName: "Acme Technologies" });
  await User.create({ name: "Sam Seeker", email: "sam@demo.com", password, role: "seeker" });
  const base = { company: acme._id, companyName: "Acme Technologies" };
  await Job.create([
    { ...base, title: "Frontend Developer", location: "Hyderabad", type: "Full-time", salary: "₹8–14 LPA", description: "Build fast, accessible interfaces with React and Tailwind." },
    { ...base, title: "Backend Engineer (Node.js)", location: "Bengaluru", type: "Full-time", salary: "₹12–20 LPA", description: "Design REST APIs and work with MongoDB at scale." },
    { ...base, title: "UI/UX Design Intern", location: "Remote", type: "Internship", salary: "₹15,000 / month", description: "Help the product team with research, wireframes and prototypes." },
    { ...base, title: "QA Analyst", location: "Pune", type: "Contract", salary: "₹6–9 LPA", description: "Plan and run manual and automated test cycles." },
  ]);
  console.log("Demo data added");
}
await mongoose.disconnect();
