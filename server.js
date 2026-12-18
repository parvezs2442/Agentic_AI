import express from "express";
import { ChatGoogle } from "@langchain/google";
import dotenv from "dotenv";
import { TavilySearch } from "@langchain/tavily";
import { createAgent } from "langchain";
import { tool } from "@langchain/core/tools";
import z from "zod";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { MemorySaver, MessagesAnnotation, StateGraph } from "@langchain/langgraph";

dotenv.config();

const PORT = process.env.PORT;
const app = express();
app.use(express.json());

//define a built in tool
const web_search = new TavilySearch({
  maxResults: 5,
  topic: "general",
});

//custom tools

const emailTool = tool(
  ({ email, content }) => {
    console.log("Email tool called");
    return `Email is send to ${email} with content ${content}`;
  },
  {
    name: "email_tool",
    description: "This tool is used to send email",
    schema: z.object({
      email: z.string().describe("reciever email"),
      content: z.string(),
    }),
  },
);

const additionTool = tool(
  ({ a, b }) => {
    console.log(`Addition tool called ,value recieved ${a} and ${b}`);
    return `Addition of ${a} and ${b} is 7`;
  },
  {
    name: "addition_tool",
    description: "This tool is used for addition",
    schema: z.object({
      a: z.number(),
      b: z.number(),
    }),
  },
);

//agent using langGraph

const tools = [emailTool, additionTool];
const model = new ChatGoogle("gemini-3.1-flash-lite").bindTools(tools);

const toolNode = new ToolNode(tools);

const agent = async (state) => {
  const result = await model.invoke(state.messages);
  return {
    messages: [result],
  };
};

const shouldContinue = async (state) => {
  if (state.messages[state.messages.length - 1].tool_calls.length > 0) {
    return "tool_node";
  } else {
    return "__end__";
  }
};

//short term memory
const checkpointer = new MemorySaver();

const graph = new StateGraph(MessagesAnnotation)
  .addNode("agent", agent)
  .addNode("tool_node", toolNode)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", shouldContinue)
  .addEdge("tool_node", "agent")
  .compile({checkpointer});

app.post("/chat", async (req, res) => {
  try {
    const { prompt } = req.body;
    const result = await graph.invoke({
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
    }, {
      configurable:{thread_id:"user1"}
    });
    console.log(result.messages);
    return res.json(result.messages[result.messages.length - 1].content);
  } catch (error) {
    return res.status(200).json({
      success: false,
      message: "Error in agents",
    });
  }
});

// app.post("/tool", async (req, res) => {
//   const { prompt } = req.body

//   //create an agent
//   const agent = createAgent({
//     model,
//     tools: [web_search, additionTool, emailTool],
//   });
//   const result = await agent.invoke({
//     messages: [
//       {
//         role: "user",
//         content: prompt,
//       },
//     ],
//   });

//   console.log(result)
//   console.log(result.messages[result.messages.length - 1].content);

//   return res.status(200).json({
//     success: true,
//     message: "Tool Worked",
//   });
// });

app.listen(PORT, () => {
  console.log(`App is listening at ${PORT}`);
});
