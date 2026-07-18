# Project Overview

- This is an AI powered Multi-tenancy B2B CRUD SaaS Full Stack application with features like authentication, Multi AI agents, Google Meet integration, Google Docs Integration, Messaging apps ( Email & Slack ) integration, LLM exposing certain tools after determining user's intent and the Backend making the call and the LLM sends the backend response to the user after summarizing it in the natural language. Firstly, organization's manager signs up via Google/Github OAuth and register an organization in the database. They can then invite other members to join the organization afterwards via email which contains a link to join their organization via Google/Github OAuth. Upon clicking the members automatically sign in to the application. The app is integrated to Google Meet such that whenever a meeting is over on Meet, a transcript of the meet is generated and saved to Google Docs, the backend which is integrated to the Google Docs detects a new transcript and downloads it and stores it for that date. Now comes the heart of this entire application, this transcript is now sent to the LLM, the LLM then summarizes the transcript, extracts proposed tasks in the tasks, compare with the previous meetings and points out the tasks which are still not completed and those which were not completed but are completed now. After a final report summarizing all this is generated, the report is firstly saved to the database for that date & then sent to groups on Slack & Email automatically. There will also be a chatbot that would be available to answer user's queries by searching the transcipts in the database via RAG.

# Tech Stack

## Frontend

────────────

- Next.js App Router
- TypeScript
- TailwindC SS
- Lucide React
- React Toastify

## Backend

────────────

- Next.js Route Handlers
- Server Components
- Server Actions (where appropriate)
- Brevo ( for Email sending )

## Database

────────────

- MongoDB
- Mongoose

## Authentication

────────────

- Google/Github OAuth

## AI

────────────

- OpenAI + Gemini + Groq (Fallback)
- RAG

## Embeddings

────────────

- MongoDB Atlas Vector Search
  (or another vector DB later)

## Storage

────────────

- Google Drive

## Messaging

────────────

- Slack
- Email

## Deployment

────────────

- Vercel

---

# Features

## Authentication

- No credentials, direct sign-in via Google/Github OAuth & OpenID.
- If directly registering, the user will be considered as the organization's manager and has to provide organization's name before signing va OAuth.
- The organization's manager can then invite other members to join via email which contains invitation link.
- Upon clicking, the user is redirected to a page to join via Google/Github OAuth and upon selecting a provider, the user signs in to the app and joins the orgainzation.
- The user can now view the transcript's report for each date, chat with the AI assistant and ask queries exactly the same as manager.
- Only the manager the manager can send invitations and update/delete the transcript report.

## Google Docs Integration

- After Google Meet's meeting is over, a transcript for that meeting is saved to the Google Docs.
- This transcript is automatically downloaded by the backend and saved to the database for that date.

## LLM Report generation

- A fallback LLM approach is used here : OpenAI -> Gemini -> Groq to avoid failures.
- The first LLM call is made and the LLM is supplied the transcript to summarize it, extract tasks discussed in it and generates an initial report with bullet points.
- The formatted date of creation of those tasks is explicitly mentioned in the initial report.
- An in-built backend tool is exposed by the LLM that finds the last inserted document in the reports collection like await reportModel.findOne().sort({ createdAt:-1 })
- The another LLM call is made with another system prompt to find the pending tasks from that last transcript report and generates the pending tasks report, if there's no last transcript report or no unfinished task, the pending task report says No unfinished tasks.
- But if there are 1 or more pending tasks for the mentioned dates, the pending tasks report mentions those as unfinished tasks since the date mentoned in the last transcript date.
- This final LLM call generates a final report after comparing the initial report and the pending tasks report.
- Then another LLM call is made which compares the initial report and the pending tasks report, if those pending tasks are not discussed or not discussed as completed, those tasks are still considered as incomplete/pending in the final report since the date mentioned in the pending tasks report.
- This final report is now stored in the database as the transcript report for that date and also sent to the integrated messaging apps( Email & Slack ).

## AI Assistant

- There's a chat widget on all the pages at the bottom-right which opens up a chat screen upon clicking.
- It is a LLM which uses the transcript report as its knowledge base to answer user's queries using RAG.

---

# Database Schema

## Organization

```
{
    _id : ObjectId alloted by MongoDB by default
    name : String, required, minlength : 5
    createdAt : default MongoDB timestamp
    updatedAt : default MongoDB timestamp
}

```

## User

```
{
    _id : ObjectId alloted by MongoDB by default
    name : String  --\, required, minlength : 2
                      --------> Provided by OAuth provider
    email : String,--/, unique, lowercase
    OrganizationId : mongoose.Schema.Types.ObjectId, ref to organization
    isManager : Boolean, default : false
    createdAt : default MongoDB timestamp
    updatedAt : default MongoDB timestamp
}

```

## Transcripts

```
{
    _id : ObjectId alloted by MongoDB by default
    OrganizationId : mongoose.Schema.Types.ObjectId, ref to organization
    transcript : String, required
    createdAt : default MongoDB timestamp
    updatedAt : default MongoDB timestamp

}

```

## Report

```
{
    _id : ObjectId alloted by MongoDB by default
    transcriptId : mongoose.Schema.Types.ObjectId, ref to transcript
    createdAt : default MongoDB timestamp
    updatedAt : default MongoDB timestamp

}

```

## Message

```
{
    _id : ObjectId alloted by MongoDB by default
    forUser : mongoose.Schema.Types.ObjectId, ref to user
    sentBy : String, enum : [user,assistant]
    createdAt : default MongoDB timestamp
    updatedAt : default MongoDB timestamp
}

```

# Frontend Pages

- Landing Page advertising the app's features.
- Dashboard to view transcript
- Profile page
- Edit Profile
- Sign In
- View Invitations page
- Individual transcript report page
- Navbar ( visible only after signing in ) contains the link to all the pages : Dashboard, profile, invitations

# UI Rules

- Dark/Light mode UI using Tailwind CSS
- Modern and eye-catching UI of all the pages using decent colors.
- Attractive layout of all the pages
- Loaders on pages and buttons ( on action )
- Toasters on backend responses
- Optismistic UI updates

# Backend Rules

- Pagination with a limit of 5 transcript reports.

# Implementation Criteria

## Phase 0

- Authentication ( OAuth ) + Members invitation.

## Phase 1

- Google Docs Integration.

## Phase 2

- LLM implementation & final report generation.

## Phase 3

- Messaging apps integration and report sending.

## Phase 4

- AI assistant integration using fallback approach.

## Phase 5

- Profile page & Edit profile implementation with backend features as well.
