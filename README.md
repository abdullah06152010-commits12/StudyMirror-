# StudyMirror

**StudyMirror turns raw study material into an adaptive learning loop.**

Upload your notes, Word docs, PDFs, or images. StudyMirror extracts key concepts, generates questions, gives instant feedback, and shows exactly what you should study next.

![React](https://img.shields.io/badge/React-18-20232A?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Backend-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-UI-06B6D4?logo=tailwindcss&logoColor=white)
![OpenRouter](https://img.shields.io/badge/OpenRouter-AI-orange)

## Hackathon Pitch

Students often have notes, PDFs, screenshots, and slides, but they do not have a clear way to turn that material into active learning.

Most study tools stop at storage or simple flashcards.

**StudyMirror goes further.**

It reads the content, finds the important concepts, creates practice questions, checks answers with explanations, and builds a live knowledge map so the learner can see weak and strong areas in one place.

This makes studying:

- more active
- more personal
- more focused
- easier to improve over time

## Why This Matters

Many students waste time on passive review.

They:

- reread notes without knowing what they actually understand
- spend too much time on topics they already know
- miss weak areas until the exam is close

StudyMirror solves this by creating a simple loop:

**upload -> process -> practice -> feedback -> progress**

## What StudyMirror Does

StudyMirror is a full-stack study platform for individual learners.

### Core user flow

1. The user signs up and verifies email.
2. The user uploads study material.
3. The system processes the file and extracts concepts.
4. The system creates quiz questions from those concepts.
5. The user starts an adaptive study session.
6. The app gives feedback, hints, and concept-level updates.
7. The knowledge map shows which topics need more attention.

### Current product features

- Email authentication with verification and password reset
- Clean dashboard for recent study material and progress
- Upload flow for:
  - PDF
  - DOCX
  - plain text
  - markdown
  - PNG
  - JPEG
  - WEBP
- AI-based concept extraction
- AI-generated questions
- Adaptive study planning
- Instant answer feedback
- Concept mastery tracking
- Knowledge map grouped by weak, improving, and confident topics
- Activity logging for the AI workflow
- Refreshed light and dark mode UI

## What Makes It Strong for a Hackathon

- Real end-to-end product, not just a concept
- Full-stack architecture with working frontend and backend
- Clear AI use case with direct user value
- Multi-step learning flow instead of a single chatbot
- Polished product feel with a strong UI/UX refresh
- Honest room for future growth

## How the AI Workflow Works

StudyMirror uses a **multi-agent workflow with specialized AI roles**.

It is not a swarm of autonomous bots. It is a structured backend pipeline where each AI role has a clear job.

### Agent roles

**1. Content Extractor**

- Reads uploaded study material
- Pulls out the raw content

**2. Assessment Agent**

- Finds important concepts
- Estimates complexity and difficulty

**3. Curriculum Agent**

- Generates questions
- Builds an adaptive study plan
- Reorders focus based on weak areas

**4. Teaching Agent**

- Checks learner answers
- Gives explanations
- Gives hints and next-focus suggestions

**5. Progress Agent**

- Updates concept scores
- Logs progress signals over time

## Product Walkthrough

### 1. Landing and Auth

The app starts with a product-style landing page and a clean authentication flow.

Users can:

- create an account
- verify email
- log in
- reset password

### 2. Dashboard

The dashboard is the main control center.

It helps users:

- continue studying
- review uploaded files
- see recent AI activity
- jump into the next best action

### 3. Upload

Users can upload study material and give it a title.

The app then:

- saves the file
- creates a document record
- triggers backend processing

### 4. Study Session

The learner answers one question at a time.

After each answer, the app shows:

- correct or incorrect result
- explanation
- hint
- understanding level
- next focus area

### 5. Knowledge Map

The knowledge map helps users see performance clearly.

Concepts are grouped into:

- Needs attention
- In progress
- Confident

This helps the user know where to revise next.

## Tech Stack

### Frontend

- React 18
- TypeScript
- Vite
- React Router
- Tailwind CSS
- shadcn/ui
- Framer Motion
- TanStack Query

### Backend

- Supabase Auth
- Supabase Postgres
- Supabase Storage
- Supabase Edge Functions

### AI Layer

- OpenRouter
- GPT-4o-mini based role prompts for learning tasks

## Architecture Overview

```text
User
  ->
React + Vite Frontend
  ->
Supabase Auth / Storage / Database
  ->
Supabase Edge Functions
  ->
OpenRouter AI Role Calls
  ->
Concepts, Questions, Feedback, Progress Updates
```

## Database Model

Main tables used in the current prototype:

- `profiles`
- `documents`
- `concepts`
- `questions`
- `user_concept_scores`
- `quiz_attempts`
- `agent_logs`
- `study_plans`

These support:

- authentication and profile data
- uploaded learning material
- generated concepts and quiz content
- concept mastery tracking
- AI activity history
- adaptive planning

## Local Setup

### Prerequisites

- Node.js 18+
- npm
- Supabase project
- OpenRouter API key

### 1. Install dependencies

```bash
npm install
```

### 2. Add frontend environment variables

Create a `.env` file in the project root:

```bash
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

### 3. Configure backend secrets for Supabase Edge Functions

Set these in your Supabase project:

```bash
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
OPENROUTER_API_KEY=your_openrouter_api_key
```

### 4. Run the app

```bash
npm run dev
```

### 5. Build for production

```bash
npm run build
```

## Project Structure

```text
src/
  components/          shared UI and layout
  pages/               route screens
  integrations/        Supabase client and generated types
  hooks/               custom hooks
  lib/                 helpers and utilities

supabase/
  functions/           edge functions for AI workflows
  migrations/          database schema and policies
```

## Hackathon Demo Flow

For a demo, show this sequence:

1. Landing page
2. Sign up or log in
3. Dashboard
4. Upload a study file
5. Start a study session
6. Submit answers and show feedback
7. Open the knowledge map

This gives judges a full story very quickly.

## What We Are Proud Of

- Strong end-to-end product thinking
- Useful AI flow with real learning value
- Clean and modern interface
- Clear separation of frontend, backend, and AI roles
- Good base for future classroom and education features

## Current Limitations

This is a hackathon-stage product, so a few areas still need work:

- automated test coverage is still very light
- some edge functions need stronger security hardening
- large bundle size warning still exists in production build
- the current version focuses on individual learners only

## Future Roadmap

- stronger backend validation and auth checks
- richer analytics for study habits
- better document parsing for larger files
- teacher and classroom workflows
- assignment sharing and reporting
- parent visibility features
- more detailed study plan controls

## Submission Assets

Before submitting, add your real links here:

- Demo video: `ADD_YOUR_LINK`
- Presentation deck: `ADD_YOUR_LINK`
- Hackathon page / Devpost: `ADD_YOUR_LINK`

## Final One-Line Summary

**StudyMirror helps students stop guessing what to study and start improving with clear, adaptive feedback.**
