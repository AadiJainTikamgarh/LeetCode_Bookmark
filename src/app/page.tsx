"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";

interface BookmarkType {
  _id: string;
  title: string;
  slug: string;
  url: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topicTags: string[];
  customTags: string[];
  notes: string;
  isSolved: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FetchPreviewType {
  title: string;
  slug: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topicTags: string[];
  url: string;
}

export default function DashboardPage() {
  const router = useRouter();

  // Core App State
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Bookmark Input Form State
  const [pasteUrl, setPasteUrl] = useState("");
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [preview, setPreview] = useState<FetchPreviewType | null>(null);
  const [customTagsInput, setCustomTagsInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [addingBookmark, setAddingBookmark] = useState(false);

  // Search & Filtering State
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("All");
  const [topicFilter, setTopicFilter] = useState("All");
  const [customTagFilter, setCustomTagFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All"); // All, Solved, Unsolved

  // Card Editing States
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState("");
  const [editingTags, setEditingTags] = useState("");
  const [savingEditId, setSavingEditId] = useState<string | null>(null);

  // Fetch all bookmarks from DB on mount
  const fetchBookmarks = async () => {
    try {
      const res = await fetch("/api/bookmarks");
      if (res.ok) {
        const data = await res.json();
        setBookmarks(data);
      } else if (res.status === 401) {
        router.push("/login");
      } else {
        setError("Failed to retrieve bookmarks.");
      }
    } catch {
      setError("An unexpected error occurred while loading bookmarks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookmarks();
  }, []);

  // Logout handler
  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        router.push("/login");
      }
    } catch {
      alert("Unable to logout due to a network issue.");
    }
  };

  // Paste / URL Input handler to trigger automatic preview fetch
  const handleUrlChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPasteUrl(val);
    setFetchError("");
    setPreview(null);

    if (!val) return;

    // Run simple validation check
    if (!val.includes("leetcode.com/problems/") && !val.includes("leetcode.cn/problems/")) {
      setFetchError("Please enter a valid LeetCode problem URL.");
      return;
    }

    setFetchingPreview(true);
    try {
      const res = await fetch("/api/leetcode/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: val }),
      });

      const data = await res.json();

      if (res.ok) {
        setPreview(data);
      } else {
        setFetchError(data.error || "Unable to extract LeetCode question details.");
      }
    } catch {
      setFetchError("Failed to connect to the metadata resolver service.");
    } finally {
      setFetchingPreview(false);
    }
  };

  // Submit new bookmark to API
  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) return;

    setAddingBookmark(true);
    try {
      // Split custom tags by commas, clean whitespaces and filter empties
      const customTags = customTagsInput
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const payload = {
        ...preview,
        customTags,
        notes: notesInput,
      };

      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        // Prepend to current lists
        setBookmarks((prev) => [data, ...prev]);
        // Clear forms
        setPasteUrl("");
        setPreview(null);
        setCustomTagsInput("");
        setNotesInput("");
      } else {
        setFetchError(data.error || "Failed to bookmark this question.");
      }
    } catch {
      setFetchError("An error occurred while attempting to save bookmark.");
    } finally {
      setAddingBookmark(false);
    }
  };

  // Toggle solved / pending status in DB
  const handleToggleSolved = async (id: string, currentSolved: boolean) => {
    try {
      const res = await fetch(`/api/bookmarks?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isSolved: !currentSolved }),
      });

      if (res.ok) {
        const updated = await res.json();
        setBookmarks((prev) =>
          prev.map((item) => (item._id === id ? updated : item))
        );
      }
    } catch {
      alert("Failed to update status.");
    }
  };

  // Enter edit mode for a bookmark
  const startEditing = (bookmark: BookmarkType) => {
    setEditingId(bookmark._id);
    setEditingNotes(bookmark.notes);
    setEditingTags(bookmark.customTags.join(", "));
  };

  // Save changes to custom notes & custom tags
  const handleSaveEdit = async (id: string) => {
    setSavingEditId(id);
    try {
      const customTags = editingTags
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      const res = await fetch(`/api/bookmarks?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: editingNotes, customTags }),
      });

      if (res.ok) {
        const updated = await res.json();
        setBookmarks((prev) =>
          prev.map((item) => (item._id === id ? updated : item))
        );
        setEditingId(null);
      } else {
        alert("Failed to save changes.");
      }
    } catch {
      alert("Failed to connect to the server.");
    } finally {
      setSavingEditId(null);
    }
  };

  // Delete a bookmark from DB
  const handleDeleteBookmark = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to remove "${title}"?`)) return;

    try {
      const res = await fetch(`/api/bookmarks?id=${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setBookmarks((prev) => prev.filter((item) => item._id !== id));
      } else {
        alert("Failed to delete bookmark.");
      }
    } catch {
      alert("Failed to execute deletion.");
    }
  };

  // Dynamic filter lists compiled from current bookmarks list
  const allTopicTags = useMemo(() => {
    const tagsSet = new Set<string>();
    bookmarks.forEach((b) => b.topicTags.forEach((t) => tagsSet.add(t)));
    return Array.from(tagsSet).sort();
  }, [bookmarks]);

  const allCustomTags = useMemo(() => {
    const tagsSet = new Set<string>();
    bookmarks.forEach((b) => b.customTags.forEach((t) => tagsSet.add(t)));
    return Array.from(tagsSet).sort();
  }, [bookmarks]);

  // Client-side Searching and Filtering logic
  const filteredBookmarks = useMemo(() => {
    return bookmarks.filter((b) => {
      // 1. Text Search matching title, topic tags, custom tags, or notes
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        b.title.toLowerCase().includes(query) ||
        b.notes.toLowerCase().includes(query) ||
        b.topicTags.some((t) => t.toLowerCase().includes(query)) ||
        b.customTags.some((t) => t.toLowerCase().includes(query));

      // 2. Difficulty Filter
      const matchesDifficulty =
        difficultyFilter === "All" || b.difficulty === difficultyFilter;

      // 3. Topic Tag Filter
      const matchesTopic =
        topicFilter === "All" || b.topicTags.includes(topicFilter);

      // 4. Custom Tag Filter
      const matchesCustomTag =
        customTagFilter === "All" || b.customTags.includes(customTagFilter);

      // 5. Solved Status Filter
      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Solved" && b.isSolved) ||
        (statusFilter === "Unsolved" && !b.isSolved);

      return (
        matchesSearch &&
        matchesDifficulty &&
        matchesTopic &&
        matchesCustomTag &&
        matchesStatus
      );
    });
  }, [bookmarks, searchQuery, difficultyFilter, topicFilter, customTagFilter, statusFilter]);

  return (
    <div className="gradient-bg flex flex-col flex-1">
      <header className="main-header">
        <div className="logo-container">
          <div className="logo-icon">λ</div>
          <span className="logo-text">AlgoKeep</span>
        </div>
        <div className="header-actions">
          <button onClick={handleLogout} className="logout-btn">
            Sign Out
          </button>
        </div>
      </header>

      <main className="dashboard-container">
        {error && (
          <div className="error-banner" style={{ margin: "0 0 1.5rem" }}>
            <span>{error}</span>
          </div>
        )}

        <div className="dashboard-grid">
          {/* LEFT SIDEBAR: BOOKMARK ADDING FORM */}
          <aside>
            <div className="glass-panel" style={{ position: "sticky", top: "90px" }}>
              <h2 className="form-title">
                <svg
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                Bookmark New Question
              </h2>

              <form onSubmit={handleAddBookmark}>
                <div className="input-group">
                  <label className="input-label" htmlFor="leetcode-url">
                    LeetCode Link
                  </label>
                  <input
                    id="leetcode-url"
                    type="url"
                    className="text-input"
                    placeholder="https://leetcode.com/problems/..."
                    value={pasteUrl}
                    onChange={handleUrlChange}
                    autoComplete="off"
                  />
                  {fetchingPreview && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.5rem", fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                      <span className="spinner" style={{ width: "14px", height: "14px", borderWidth: "1.5px" }} />
                      <span>Resolving official LeetCode metadata...</span>
                    </div>
                  )}
                  {fetchError && (
                    <span style={{ fontSize: "0.8rem", color: "#f87171", marginTop: "0.35rem" }}>
                      {fetchError}
                    </span>
                  )}
                </div>

                {preview && (
                  <div className="preview-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                      <span className="preview-title">{preview.title}</span>
                      <span className={`difficulty-badge ${preview.difficulty.toLowerCase()}`}>
                        <span className="difficulty-dot" />
                        {preview.difficulty}
                      </span>
                    </div>

                    {preview.topicTags.length > 0 && (
                      <div className="tags-section" style={{ margin: "0.5rem 0" }}>
                        {preview.topicTags.map((tag) => (
                          <span key={tag} className="tag tag-official">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="input-group" style={{ marginTop: "1rem" }}>
                      <label className="input-label" htmlFor="custom-tags-input">
                        Custom Tags (comma separated)
                      </label>
                      <input
                        id="custom-tags-input"
                        type="text"
                        className="text-input"
                        placeholder="e.g. revise, recursion, binary-search"
                        value={customTagsInput}
                        onChange={(e) => setCustomTagsInput(e.target.value)}
                      />
                    </div>

                    <div className="input-group">
                      <label className="input-label" htmlFor="custom-notes-input">
                        Personal Study Notes
                      </label>
                      <textarea
                        id="custom-notes-input"
                        className="text-input"
                        style={{ minHeight: "80px", resize: "vertical" }}
                        placeholder="e.g. Remember to check edge cases for negative bounds. O(N) space."
                        value={notesInput}
                        onChange={(e) => setNotesInput(e.target.value)}
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn-primary"
                      style={{ width: "100%", marginTop: "0.5rem" }}
                      disabled={addingBookmark}
                    >
                      {addingBookmark ? <span className="spinner" /> : "Save to Dashboard"}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </aside>

          {/* RIGHT VIEWPORT: SEARCH, FILTERS, CARDS GRID */}
          <section>
            {/* Search and Filters panel */}
            <div className="filter-bar">
              <div className="search-wrapper">
                <svg
                  className="search-icon"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="text"
                  className="text-input search-input"
                  placeholder="Search by title, tags, or notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="filter-group">
                <select
                  className="select-filter"
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                  aria-label="Filter by difficulty"
                >
                  <option value="All">All Levels</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>

                <select
                  className="select-filter"
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  aria-label="Filter by topic tag"
                >
                  <option value="All">All Topics</option>
                  {allTopicTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>

                <select
                  className="select-filter"
                  value={customTagFilter}
                  onChange={(e) => setCustomTagFilter(e.target.value)}
                  aria-label="Filter by custom tag"
                >
                  <option value="All">All Custom Tags</option>
                  {allCustomTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>

                <select
                  className="select-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                >
                  <option value="All">All Status</option>
                  <option value="Unsolved">Pending</option>
                  <option value="Solved">Solved</option>
                </select>
              </div>
            </div>

            {/* Bookmarks Display Area */}
            {loading ? (
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "250px" }}>
                <span className="spinner" style={{ width: "32px", height: "32px" }} />
              </div>
            ) : filteredBookmarks.length === 0 ? (
              <div className="empty-state">
                <h3 className="empty-state-title">No bookmarks found</h3>
                <p className="empty-state-text">
                  {bookmarks.length === 0
                    ? "Get started by pasting a LeetCode problem link into the sidebar form!"
                    : "Try adjusting your filters or search query to locate your bookmark."}
                </p>
              </div>
            ) : (
              <div className="cards-grid">
                {filteredBookmarks.map((bookmark) => (
                  <article
                    key={bookmark._id}
                    className={`bookmark-card ${bookmark.isSolved ? "solved" : ""}`}
                  >
                    <div>
                      {/* Card Header: Difficulty + Checkbox */}
                      <div className="card-top">
                        <span className={`difficulty-badge ${bookmark.difficulty.toLowerCase()}`}>
                          <span className="difficulty-dot" />
                          {bookmark.difficulty}
                        </span>

                        <label className="solved-checkbox-label">
                          <input
                            type="checkbox"
                            className="solved-checkbox"
                            checked={bookmark.isSolved}
                            onChange={() => handleToggleSolved(bookmark._id, bookmark.isSolved)}
                            aria-label={`Mark ${bookmark.title} as solved`}
                          />
                          <span>Solved</span>
                        </label>
                      </div>

                      {/* Card Title Link */}
                      <a
                        href={bookmark.url}
                        className="card-title-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open on LeetCode"
                      >
                        {bookmark.title}
                      </a>

                      {/* Card Tags: Official + Custom */}
                      {(bookmark.topicTags.length > 0 || bookmark.customTags.length > 0) && (
                        <div className="tags-section">
                          {bookmark.topicTags.map((tag) => (
                            <span key={tag} className="tag tag-official">
                              {tag}
                            </span>
                          ))}
                          {bookmark.customTags.map((tag) => (
                            <span key={tag} className="tag tag-custom">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Card Body: Notes and Edit View */}
                      {editingId === bookmark._id ? (
                        <div>
                          <label className="input-label" htmlFor={`edit-tags-${bookmark._id}`} style={{ display: "block", marginBottom: "0.25rem" }}>
                            Edit Custom Tags (comma sep.)
                          </label>
                          <input
                            id={`edit-tags-${bookmark._id}`}
                            type="text"
                            className="text-input"
                            style={{ padding: "0.4rem 0.6rem", fontSize: "0.85rem", marginBottom: "0.75rem" }}
                            value={editingTags}
                            onChange={(e) => setEditingTags(e.target.value)}
                          />

                          <label className="input-label" htmlFor={`edit-notes-${bookmark._id}`} style={{ display: "block", marginBottom: "0.25rem" }}>
                            Edit Study Notes
                          </label>
                          <textarea
                            id={`edit-notes-${bookmark._id}`}
                            className="card-notes-edit"
                            value={editingNotes}
                            onChange={(e) => setEditingNotes(e.target.value)}
                          />

                          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
                            <button
                              onClick={() => handleSaveEdit(bookmark._id)}
                              className="btn-primary"
                              style={{ padding: "0.4rem 0.8rem", fontSize: "0.8rem" }}
                              disabled={savingEditId === bookmark._id}
                            >
                              {savingEditId === bookmark._id ? (
                                <span className="spinner" style={{ width: "12px", height: "12px", borderWidth: "1.5px" }} />
                              ) : (
                                "Save"
                              )}
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="logout-btn"
                              style={{ padding: "0.4rem 0.8rem", fontSize: "0.8rem" }}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        bookmark.notes && (
                          <div className="card-notes">
                            {bookmark.notes}
                          </div>
                        )
                      )}
                    </div>

                    {/* Card Footer: Date + Actions */}
                    <div className="card-footer">
                      <span className="date-text">
                        Bookmarked: {new Date(bookmark.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })}
                      </span>

                      <div className="card-actions">
                        {editingId !== bookmark._id && (
                          <button
                            onClick={() => startEditing(bookmark)}
                            className="btn-icon"
                            title="Edit notes and tags"
                            aria-label="Edit bookmark details"
                          >
                            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteBookmark(bookmark._id, bookmark.title)}
                          className="btn-icon delete"
                          title="Delete bookmark"
                          aria-label="Delete bookmark"
                        >
                          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
