# 🛡️ Heimdall - The AI Code Guardian

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-green)

**Heimdall** is an intelligent, AI-powered GitHub Pull Request review bot for Discord. Built with **LangGraph** and **LangChain**, it acts as an autonomous agent that fetches, analyzes, and provides deep insights into your code changes directly within your Discord workflow.

## 🚀 Features

- **🤖 Autonomous Analysis**: Goes beyond linting. Uses LLMs (OpenAI, Anthropic, Gemini) to understand context, find logic errors, and suggest architectural improvements.
- **💬 Interactive Discussions**: Starts a dedicated Discord thread for each PR. You can **chat with the bot** to ask follow-up questions about its review.
- **🔄 Team Lead Handover**: Automatically detects when a PR is approved and generates a structured "Handover" packet for your Team Lead to facilitate final merge approval.
- **🔒 Stateful Context**: Remembers the context of the PR and the conversation history, allowing for natural, multi-turn interactions.
- **🏢 Organization Control**: Can be configured to only review PRs from a specific GitHub organization for security.

## 🛠️ Quick Start

### Prerequisites

- Node.js 20+
- Discord Bot Token (with Message Content Intent)
- GitHub Personal Access Token
- OpenAI / Anthropic / Google Gemini API Key
- MongoDB (for connection string)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/heimdall.git
   cd heimdall
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and fill in your details:
   ```env
   DISCORD_TOKEN=your_token
   GITHUB_TOKEN=your_token
   OPENAI_API_KEY=sk-...
   TEAM_LEAD_USERNAME=admin  # IMPORTANT: The Discord username (not display name) of the person to tag for final approvals
   ```

4. **Build and Run**
   ```bash
   npm run build
   npm start
   ```

   *For development:*
   ```bash
   npm run dev
   ```

## 📖 Usage

Invitation Heimdall to your server and ensure it has permissions to **Read Messages**, **Send Messages**, **Create Public Threads**, and **Embed Links**.

To review a PR, simply mention the bot with the link:

```
@Heimdall review https://github.com/owner/repo/pull/123
```

Heimdall will:
1.  Create a new thread.
2.  Analyze the PR.
3.  Post a detailed review.
4.  If approved, tag the configured Team Lead for handover.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1.  Fork the Project
2.  Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3.  Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4.  Push to the Branch (`git push origin feature/AmazingFeature`)
5.  Open a Pull Request

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
