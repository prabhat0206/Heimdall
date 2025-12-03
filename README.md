# Heimdall - AI Code Review Bot

Your vigilant code guardian. Heimdall watches over your pull requests with AI-powered insights, protecting your codebase from threats.

## Features

- 🛡️ Simple command: `@Heimdall review <github-pr-url>`
- 🔍 AI-powered code analysis using LangGraph
- 📊 Structured review with security, performance, and style checks
- 💬 Beautiful Discord embeds with review results
- 🚀 No database required - fully stateless

## Quick Start

### 1. Prerequisites

- Node.js 20+
- Discord Bot Token
- GitHub Personal Access Token
- OpenAI or Anthropic API Key

### 2. Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your tokens
```

### 3. Configuration

Create a `.env` file with:

```bash
DISCORD_TOKEN=your_discord_bot_token
GITHUB_TOKEN=ghp_your_github_token
OPENAI_API_KEY=sk_your_openai_key
LLM_PROVIDER=openai
LLM_MODEL=gpt-4-turbo-preview
```

### 4. Run

```bash
# Development mode with hot reload
npm run dev

# Production build
npm run build
npm start
```

## Usage

In any Discord channel where the bot is present:

```
@Heimdall review https://github.com/owner/repo/pull/123
```

Heimdall will:
1. Fetch the PR data from GitHub
2. Analyze the code changes with AI
3. Generate a detailed review
4. Reply with a formatted embed

## Setup Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create New Application
3. Go to Bot section → Add Bot
4. Enable "Message Content Intent" under Privileged Gateway Intents
5. Copy the bot token
6. Generate invite URL:
   - OAuth2 → URL Generator
   - Scopes: `bot`
   - Permissions: `Send Messages`, `Read Message History`, `Embed Links`
7. Invite bot to your server

## Setup GitHub Token

1. Go to GitHub Settings → Developer Settings → Personal Access Tokens
2. Generate new token (classic)
3. Select scopes:
   - `repo` (for private repos)
   - `public_repo` (for public repos only)
4. Copy token

## Project Structure

```
pr-review-bot/
├── src/
│   ├── index.ts              # Entry point
│   ├── config.ts             # Configuration
│   ├── bot/                  # Discord bot logic
│   ├── github/               # GitHub API integration
│   ├── ai/                   # LangGraph workflow
│   │   ├── graph.ts          # Main workflow
│   │   └── agents/           # AI agents
│   └── utils/                # Utilities
├── prompts/                  # LLM prompt templates
└── package.json
```

## Tech Stack

- **Discord.js** - Discord bot framework
- **Octokit** - GitHub API client
- **LangGraph** - AI workflow orchestration
- **LangChain** - LLM integration
- **TypeScript** - Type safety

## License

MIT
