import mongoose, { Schema, Document } from "mongoose";

export interface IMessage {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
}

export interface IPRContext extends Document {
  prUrl: string;
  threadId: string; // Discord message ID of the root review
  channelId: string; // Discord channel ID where the review was posted
  userId?: string; // Discord user ID who requested the review
  messageIds: string[]; // IDs of all messages in the thread (chunks, replies)
  history: IMessage[];
  analysis: any; // Cached analysis result
  prData: any; // Cached PR data
  lastUpdated: Date;
}

const MessageSchema = new Schema({
  role: { type: String, enum: ["user", "assistant", "system"], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
});

const PRContextSchema = new Schema({
  prUrl: { type: String, required: true, index: true },
  threadId: { type: String, required: true, unique: true, index: true },
  channelId: { type: String, required: true, index: true },
  userId: { type: String, index: true },
  messageIds: { type: [String], index: true, default: [] },
  history: [MessageSchema],
  analysis: { type: Schema.Types.Mixed },
  prData: { type: Schema.Types.Mixed },
  lastUpdated: { type: Date, default: Date.now },
});

export const PRContext = mongoose.model<IPRContext>(
  "PRContext",
  PRContextSchema
);
