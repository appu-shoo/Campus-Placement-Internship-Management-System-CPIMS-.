# 🎓 Campus Placement & Internship Management System (CPIMS)

### 🚀 Transforming Campus Recruitment into a Smarter Digital Experience

<p align="center">

**One Platform. Three Roles. Endless Opportunities.**

</p>

---

## 🌟 About the Project

The **Campus Placement & Internship Management System (CPIMS)** is an advanced, database-driven web application designed to simplify and automate the campus recruitment process.

It provides a centralized platform that connects **students, placement officers, and company recruiters**, making placement and internship activities more organized, transparent, efficient, and accessible.

From student registration and job discovery to eligibility verification, application tracking, interview scheduling, and final placement offers, CPIMS brings the entire recruitment journey into one integrated system.

🎯 **Our Vision:** To make campus recruitment smarter, faster, more transparent, and technology-driven.

---

## 💡 Why CPIMS?

Traditional campus recruitment often involves scattered information, manual record maintenance, communication gaps, and time-consuming eligibility verification.

CPIMS addresses these challenges through:

- ⚡ Automated eligibility verification.
- 🎯 Centralized job and internship management.
- 📄 Digital student profiles and resume management.
- 🔔 Real-time application status notifications.
- 📊 Data-driven placement analytics.
- 🔐 Secure, role-based access for every user.
- 🤝 Seamless coordination between students, recruiters, and placement officers.

---

## 👥 User Roles & Functionalities

### 🎓 1. Student Portal

A dedicated space for students to explore opportunities and manage their placement journey.

- 📝 Student registration and secure login.
- 👤 Profile and academic details management.
- 🛠️ Skills management and resume uploads.
- 🔍 Browse and filter job and internship opportunities.
- ✅ Automated eligibility checking.
- 📩 Apply for eligible opportunities.
- 📌 Track application progress and history.
- 🎤 View interview schedules and results.
- 🏆 Manage placement offers.
- 🔔 Receive important notifications.
- 📊 Personalized placement dashboard.

### 🏢 2. Company / Recruiter Portal

A platform for recruiters to manage recruitment activities efficiently.

- 🏬 Company registration and profile management.
- 📋 Create and manage job and internship postings.
- 🎯 Define eligibility requirements.
- 👨‍🎓 View applicants and student profiles.
- 📄 Access student resumes.
- ⭐ Shortlist or reject candidates.
- 📅 Schedule interviews.
- 📝 Update recruitment progress and interview results.
- 📊 Monitor recruitment activities.

### 🛡️ 3. Admin / Placement Officer Portal

A centralized control panel for managing the complete campus placement process.

- 📊 Comprehensive admin dashboard.
- 👥 Manage students, companies, and departments.
- 🏢 Approve or reject company registrations.
- 💼 Create and manage job and internship opportunities.
- ✅ Configure eligibility criteria.
- 📑 Monitor and manage applications.
- 🎤 Manage interview rounds and schedules.
- 🏆 Track placement offers and selections.
- 📈 Generate placement analytics and reports.
- 🔔 Manage notifications and system activities.

---

## ⚙️ Core Features

| Feature | Description |
|---|---|
| 🔐 Authentication | Secure login and role-based access |
| 👤 Profile Management | Student and company profile management |
| 💼 Opportunity Management | Centralized job and internship postings |
| 🎯 Eligibility Engine | Automatic verification of student eligibility |
| 📩 Application Tracking | Complete recruitment application lifecycle |
| 🎤 Interview Management | Interview scheduling and result tracking |
| 🏆 Placement Management | Offer generation and acceptance tracking |
| 📊 Analytics Dashboard | Interactive placement statistics |
| 📁 Report Generation | Export reports in CSV, Excel, and PDF formats |
| 🔔 Notifications | Important updates and recruitment alerts |

---

## 🧠 Smart Eligibility Verification

One of the major features of CPIMS is its **automated eligibility verification engine**.

Before applying, the system evaluates students against the requirements defined by the company.

The eligibility engine considers:

- 🎓 Minimum CGPA requirements.
- 📚 Active backlog restrictions.
- 🏫 Eligible departments.
- 📅 Graduation year.
- 🛠️ Required technical skills.
- ⏳ Application deadlines.
- 📌 Job posting availability.

**Result:** Students can understand whether they are eligible and identify the reasons when they do not meet the requirements.

---

## 🔄 Recruitment Workflow

CPIMS manages the complete recruitment lifecycle through a structured workflow.

```text
🎓 Student Registration
          ↓
👤 Profile Completion
          ↓
📄 Resume Upload
          ↓
🔍 Browse Opportunities
          ↓
🎯 Eligibility Verification
          ↓
📩 Application Submission
          ↓
🏢 Recruiter Review
          ↓
⭐ Shortlisting
          ↓
🎤 Interview Scheduling
          ↓
📝 Interview Results
          ↓
🏆 Candidate Selection
          ↓
📃 Placement Offer
          ↓
✅ Offer Acceptance / Rejection
```

---

## 🗄️ Database Architecture

The application is powered by **MySQL 8.0**, with a structured relational database designed to maintain data consistency, integrity, and efficient retrieval.

### 📚 Core Database Tables

The database consists of 18 core relational tables:

1. `users`
2. `departments`
3. `students`
4. `academic_records`
5. `companies`
6. `job_postings`
7. `eligibility_criteria`
8. `skills`
9. `student_skills`
10. `job_required_skills`
11. `applications`
12. `application_status_history`
13. `interview_rounds`
14. `interview_schedules`
15. `interview_results`
16. `placement_offers`
17. `notifications`
18. `admin_activity_logs`

### 🔗 Database Design Highlights

- Primary and foreign key relationships.
- Normalization up to Third Normal Form (3NF).
- One-to-many and many-to-many relationships.
- Referential integrity.
- Unique and check constraints.
- Indexing for improved query performance.
- Structured application status history.

---

## 🧩 Advanced DBMS Concepts Implemented

This project demonstrates practical implementation of advanced database management concepts.

| DBMS Concept | Implementation |
|---|---|
| 📝 SQL Queries | DDL, DML, and DQL |
| 🔗 Joins | INNER, LEFT, and RIGHT JOIN |
| 📊 Aggregations | GROUP BY, HAVING, COUNT, AVG, SUM |
| 🔍 Subqueries | Nested and correlated queries |
| 👁️ Views | Placement and recruitment summaries |
| ⚙️ Stored Procedures | Application and placement operations |
| 🧮 Stored Functions | Eligibility and placement calculations |
| ⚡ Triggers | Automatic history and notification updates |
| 🔒 Transactions | COMMIT, ROLLBACK, and SAVEPOINT |
| 🚀 Indexing | Query performance optimization |
| 🛡️ ACID Properties | Transaction reliability and consistency |

---

## 📊 Analytics & Reporting

CPIMS provides an interactive dashboard to convert recruitment data into meaningful insights.

### 📈 Key Analytics

- 👥 Total registered students.
- 🏢 Total registered companies.
- 💼 Available jobs and internships.
- 📩 Total applications received.
- 🏆 Selected and rejected candidates.
- 📊 Overall placement percentage.
- 💰 Average and highest salary package.
- 🏫 Department-wise placement statistics.
- 📅 Monthly recruitment trends.
- 📌 Application status distribution.

### 📁 Exportable Reports

- Student reports.
- Company reports.
- Job and internship reports.
- Application reports.
- Selected candidates reports.
- Department-wise placement reports.

---

## 🛠️ Technology Stack

### 💻 Frontend
- HTML5
- CSS3
- JavaScript
- Bootstrap 5
- Chart.js

### ⚙️ Backend
- Python 3
- Flask
- Flask Sessions
- MySQL Connector/Python

### 🗄️ Database
- MySQL 8.0
- MySQL Workbench

### 📦 Supporting Libraries
- Werkzeug
- python-dotenv
- Pandas
- OpenPyXL
- ReportLab

### 🔧 Development Tools
- Visual Studio Code
- Antigravity
- Git and GitHub

---

## 🔐 Security & Data Protection

Security is an important part of CPIMS.

- 🔑 Password hashing.
- 🛡️ Role-based authentication and authorization.
- 🔒 Secure session management.
- 🚫 SQL injection prevention using parameterized queries.
- 🧹 Input validation and XSS protection.
- 📂 Secure resume upload validation.
- 🔐 Environment-based configuration and secret management.
- 🏢 Recruiter access restricted to their own company data.

---

## 🚀 Installation & Execution

Follow these steps to run the project on your local Windows system.

### 1️⃣ Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
```

### 2️⃣ Navigate to the Project Folder

```bash
cd Campus_Placement_WebApp
```

### 3️⃣ Create a Virtual Environment

```bash
python -m venv venv
```

### 4️⃣ Activate the Virtual Environment

```bash
venv\Scripts\activate
```

### 5️⃣ Install Dependencies

```bash
pip install -r requirements.txt
```

### 6️⃣ Configure Environment Variables

Create a `.env` file in the project root and configure the required application and MySQL database settings.

### 7️⃣ Set Up the Database

Open MySQL Workbench, connect to your MySQL Server, and execute the SQL scripts in the `database/` directory in the order specified in the project documentation.

### 8️⃣ Run the Application

```bash
python run.py
```

### 9️⃣ Open in Browser

```text
http://127.0.0.1:5000/
```

---

## 🧪 Testing & Validation

The project includes test scenarios covering important application workflows:

- ✅ User registration and authentication.
- ✅ Duplicate account prevention.
- ✅ Role-based access control.
- ✅ Company approval workflow.
- ✅ Job and internship creation.
- ✅ Student eligibility verification.
- ✅ Application submission and duplicate prevention.
- ✅ Interview scheduling and results.
- ✅ Placement offer management.
- ✅ Database transaction handling.
- ✅ Report generation.
- ✅ Unauthorized access prevention.

---

## 🔮 Future Enhancements

CPIMS can be extended with intelligent and automated recruitment capabilities.

- 🤖 AI-powered resume analysis.
- 🎯 Intelligent job recommendations.
- 🧠 AI-based skill gap analysis.
- 📊 Predictive placement analytics.
- 💬 Integrated recruiter-student communication.
- 📱 Mobile application support.
- 📧 Automated email and SMS alerts.
- 🌐 Integration with external job portals.

---

## 🎯 Project Objectives

- To develop a centralized campus recruitment platform.
- To reduce manual placement-related activities.
- To automate student eligibility verification.
- To improve communication between students and recruiters.
- To demonstrate advanced DBMS concepts through a real-world application.
- To provide meaningful insights through data analytics and reporting.

---

## 👩‍💻 Developed By

**Apoorva S.**

Computer Science and Engineering  
SJB Institute of Technology (SJBIT), Bengaluru.

**Project:** Campus Placement & Internship Management System (CPIMS)

---

## ⭐ A Small Step Towards Smarter Campus Recruitment

CPIMS is more than a placement management application. It is an effort to bring students, institutions, and recruiters together through technology, automation, and intelligent data management.

**Connecting Talent with Opportunity. Simplifying Recruitment. Empowering Careers.** 🚀

---

<p align="center">

### 💙 If you find this project interesting, don't forget to give it a ⭐ on GitHub!

**Built with 💻, ☕ and a vision for smarter campus placements.**

</p>
