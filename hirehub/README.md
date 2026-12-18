# HireHub – Job Board & Applicant Portal (MERN)

Companies post job listings and track applicants. Job seekers upload a resume and apply.

## Requirements
Node.js 20.6 or newer, and MongoDB Community Server running locally (or a MongoDB Atlas link).

## Run
Terminal 1:
    cd server
    npm install
    cp .env.example .env      (Windows: copy .env.example .env)
    npm run seed              (optional: demo accounts and jobs)
    npm run dev

Terminal 2:
    cd client
    npm install
    npm run dev

Open http://localhost:5173

Demo logins after `npm run seed` (password demo123):
- Company: acme@demo.com
- Job seeker: sam@demo.com

## Roles and what each can do
Company
- Post, edit, close/reopen and delete its own job listings
- See the applicants of its own jobs, read cover notes, download resumes
- Move each applicant through: applied -> shortlisted -> rejected / hired

Job seeker
- Upload, replace, download or remove one resume (PDF, DOC, DOCX, max 5 MB)
- Search open jobs by title, company, location and type
- Apply once per job with an optional cover note, track the status, withdraw

## Build order and files
1. server/models.js – User (with role), Job and Application schemas
2. server/server.js – register, login, role check, company routes, seeker routes, resume upload
3. server/seed.js – optional demo data
4. client/src/api.js – sends requests with the login token, uploads and downloads files
5. client/src/shared.jsx – header, status badge, error/401 handling
6. client/src/App.jsx – shows Auth, CompanyDashboard or SeekerDashboard by role
7. client/src/Auth.jsx – register (choose account type) and login
8. client/src/CompanyDashboard.jsx + Applicants.jsx – listings and applicant tracking
9. client/src/SeekerDashboard.jsx + Resume.jsx – job search, applications, resume
10. client/src/index.css – Tailwind and shared styles

## How access control works
Login returns a JWT holding the user id and role. The server checks it on every request:
- `auth` rejects missing or expired tokens (401)
- `allow("company")` / `allow("seeker")` reject the wrong account type (403)
- Company queries always filter by `company: req.userId`, so one company can never see or change another's jobs or applicants
- A resume can be downloaded only by the applicant or the company that owns that job
- The React app also shows only the portal for the user's role, but the real protection is on the server

## Resume files
Files are saved in server/uploads with random names (never served as public static files).
The file type is checked by extension and by its first bytes. When someone applies, the resume is copied
so the application keeps its own version even if the seeker later replaces or removes their resume.
