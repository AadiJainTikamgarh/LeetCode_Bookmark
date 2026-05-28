import { checkAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  // Security check
  const authenticated = await checkAuth();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { url } = await req.json();
    if (!url) {
      return NextResponse.json(
        { error: "URL is required" },
        { status: 400 }
      );
    }

    // Extract problem slug from URL
    // e.g. https://leetcode.com/problems/two-sum/description/
    const match = url.match(/problems\/([a-zA-Z0-9-]+)/);
    const slug = match ? match[1] : null;

    if (!slug) {
      return NextResponse.json(
        { error: "Invalid LeetCode question URL. Could not extract problem slug." },
        { status: 400 }
      );
    }

    // Query LeetCode GraphQL API
    const query = `
      query questionTitle($titleSlug: String!) {
        question(titleSlug: $titleSlug) {
          title
          difficulty
          topicTags {
            name
          }
        }
      }
    `;

    const response = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      },
      body: JSON.stringify({
        query,
        variables: { titleSlug: slug },
      }),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch question data from LeetCode API." },
        { status: 502 }
      );
    }

    const result = await response.json();
    const question = result?.data?.question;

    if (!question) {
      return NextResponse.json(
        { error: `Question with slug "${slug}" not found on LeetCode.` },
        { status: 404 }
      );
    }

    const topicTags = question.topicTags?.map((t: { name: string }) => t.name) || [];

    return NextResponse.json({
      title: question.title,
      slug,
      difficulty: question.difficulty,
      topicTags,
      url,
    });
  } catch (error) {
    console.error("LeetCode Fetch Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while fetching question details." },
      { status: 500 }
    );
  }
}
