import mongoose, { Schema, Document, Model } from "mongoose";

export interface IBookmark extends Document {
  title: string;
  slug: string;
  url: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topicTags: string[];
  customTags: string[];
  notes: string;
  isSolved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BookmarkSchema = new Schema<IBookmark>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, index: true },
    url: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      required: true,
    },
    topicTags: { type: [String], default: [] },
    customTags: { type: [String], default: [] },
    notes: { type: String, default: "" },
    isSolved: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

// Prevent compiling model multiple times in hot-reloads
const Bookmark: Model<IBookmark> =
  mongoose.models.Bookmark || mongoose.model<IBookmark>("Bookmark", BookmarkSchema);

export default Bookmark;
