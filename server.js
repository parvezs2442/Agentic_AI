import express from "express";
import { ChatGoogle } from "@langchain/google";
import dotenv from "dotenv";
import { TavilySearch } from "@langchain/tavily";
import { context, createAgent } from "langchain";

dotenv.config();

const PORT = process.env.PORT;
const app = express();
app.use(express.json())

const model = new ChatGoogle("gemini-3.1-flash-lite");

//define a built in tool
const web_search = new TavilySearch({
  maxResults: 5,
  topic: "general",
});

app.post("/tool", async (req, res) => {
  const { prompt } = req.body

  //create an agent
  const agent = createAgent({
    model,
    tools: [web_search],
  });
  const result = await agent.invoke({
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  console.log(result.messages[result.messages.length - 1].content);

  return res.status(200).json({
    success: true,
    message: "Tool Worked",
  });
});

app.listen(PORT, () => {
  console.log(`App is listening at ${PORT}`);
});
