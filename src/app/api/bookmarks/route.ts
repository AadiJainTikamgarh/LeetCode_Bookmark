import { checkAuth } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import Bookmark from "@/models/Bookmark";
import { NextResponse } from "next/server";

// 1. GET: Fetch all bookmarks
export async function GET() {
  const authenticated = await checkAuth();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectToDatabase();
    const bookmarks = await Bookmark.find({}).sort({ createdAt: -1 });
    return NextResponse.json(bookmarks);
  } catch (error) {
    console.error("GET Bookmarks Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch bookmarks" },
      { status: 500 }
    );
  }
}

// 2. POST: Add a new bookmark
export async function POST(req: Request) {
  const authenticated = await checkAuth();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { url, title, slug, difficulty, topicTags, customTags, notes } = body;

    if (!url || !title || !slug || !difficulty) {
      return NextResponse.json(
        { error: "Missing required fields (url, title, slug, difficulty)" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Check if question is already bookmarked
    const existing = await Bookmark.findOne({ slug });
    if (existing) {
      return NextResponse.json(
        { error: `"${title}" is already bookmarked.` },
        { status: 409 }
      );
    }

    const newBookmark = await Bookmark.create({
      title,
      slug,
      url,
      difficulty,
      topicTags: topicTags || [],
      customTags: customTags || [],
      notes: notes || "",
      isSolved: false,
    });

    return NextResponse.json(newBookmark, { status: 201 });
  } catch (error) {
    console.error("POST Bookmark Error:", error);
    return NextResponse.json(
      { error: "Failed to create bookmark" },
      { status: 500 }
    );
  }
}

// 3. PUT: Update a bookmark's notes, customTags, or isSolved status
export async function PUT(req: Request) {
  const authenticated = await checkAuth();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Bookmark ID is required" }, { status: 400 });
    }

    const body = await req.json();
    const { customTags, notes, isSolved } = body;

    await connectToDatabase();

    const updateData: Record<string, unknown> = {};
    if (customTags !== undefined) updateData.customTags = customTags;
    if (notes !== undefined) updateData.notes = notes;
    if (isSolved !== undefined) updateData.isSolved = isSolved;

    const updated = await Bookmark.findByIdAndUpdate(id, updateData, {
      new: true,
    });

    if (!updated) {
      return NextResponse.json({ error: "Bookmark not found" }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT Bookmark Error:", error);
    return NextResponse.json(
      { error: "Failed to update bookmark" },
      { status: 500 }
    );
  }
}

// 4. DELETE: Remove a bookmark
export async function DELETE(req: Request) {
  const authenticated = await checkAuth();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Bookmark ID is required" }, { status: 400 });
    }

    await connectToDatabase();

    const deleted = await Bookmark.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json({ error: "Bookmark not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Bookmark deleted" });
  } catch (error) {
    console.error("DELETE Bookmark Error:", error);
    return NextResponse.json(
      { error: "Failed to delete bookmark" },
      { status: 500 }
    );
  }
}
