# DevSprint Studio

An EdTech and productivity command center built with HTML, Bootstrap, JavaScript, Firebase Authentication, and Firebase Realtime Database (`asia-southeast1`), with local storage fallback and JSON backup/restore.

## Features
- **Subject & Syllabus Tracker:** Add subjects, track logged focus minutes, and cycle topic revision statuses (`Pending` → `In Progress` → `Revised`) with automatic progress bars.
- **Focus Sprint Timer:** Run `25m Focus`, `45m Lab`, or `5m Break` sessions and log completed study minutes to a selected subject.
- **Resume Readiness Checklist:** Track core career and resume milestones with real-time completion percentage.
- **Quick-Revision Concept Vault:** Save and organize concise notes, formulas, and complexity takeaways by subject.
- **Study Squad (Max 5):** Sign in with Email/Password, claim a unique `@handle`, send or respond to friend requests, and view real-time status and focus updates from up to 5 approved peers.
- **Data Portability:** Export or import workspace data as JSON anytime.

## Tech Stack
- Frontend: HTML5, CSS3, Bootstrap 5, Bootstrap Icons, Vanilla JavaScript
- Backend / Cloud: Firebase Authentication & Firebase Realtime Database (`asia-southeast1`)
- Local Persistence: Browser `localStorage` + JSON Export/Import

## Setup & Running Locally
1. Clone the repository:
   ```bash
   git clone [https://github.com/keerthi-reddy-1/devsprint-studio.git](https://github.com/keerthi-reddy-1/devsprint-studio.git)
   cd devsprint-studio