import React, { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";

const TITLE_LIMIT = 80;
const TEXT_LIMIT = 500;
const emptyForm = { title: "", text: "" };

const Posts = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const showError = (error, fallback) => {
    setIsError(true);
    setMessage(error.response?.data?.message || fallback);
  };

  const loadPosts = async (pageNumber) => {
    try {
      const res = await API.get(`/posts?page=${pageNumber}`);
      setPosts(res.data.posts);
      setPage(res.data.page);
      setTotalPages(res.data.totalPages);
    } catch (error) {
      showError(error, "Failed to load posts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts(1);
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const stopEditing = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const startEditing = (post) => {
    setEditingId(post._id);
    setForm({ title: post.title, text: post.text });
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = editingId
        ? await API.put(`/posts/${editingId}`, form)
        : await API.post("/posts", form);
      setIsError(false);
      setMessage(res.data.message);
      await loadPosts(editingId ? page : 1);
      stopEditing();
    } catch (error) {
      showError(error, "Failed to save the post.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post) => {
    if (!window.confirm("Delete this post?")) return;

    try {
      const res = await API.delete(`/posts/${post._id}`);
      setIsError(false);
      setMessage(res.data.message);
      if (editingId === post._id) stopEditing();
      await loadPosts(page);
    } catch (error) {
      showError(error, "Failed to delete the post.");
    }
  };

  return (
    <div className="page-container" style={{ maxWidth: "760px" }}>
      <div className="page-header">
        <h1 className="page-title">Community Posts</h1>
        <p className="page-subtitle">Posts are stored encrypted in the database.</p>
      </div>

      {message && <div className={isError ? "error-box" : "success-box"}>{message}</div>}

      <form className="page-card" onSubmit={handleSubmit}>
        <h2>{editingId ? "Edit your post" : "Write a post"}</h2>

        <div className="form-group">
          <label className="form-label" htmlFor="post-title">Title</label>
          <input
            id="post-title"
            className="form-input"
            name="title"
            value={form.title}
            onChange={handleChange}
            maxLength={TITLE_LIMIT}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="post-text">
            Text ({form.text.length}/{TEXT_LIMIT})
          </label>
          <textarea
            id="post-text"
            className="form-textarea"
            name="text"
            rows={4}
            value={form.text}
            onChange={handleChange}
            maxLength={TEXT_LIMIT}
            required
          />
        </div>

        <div style={{ display: "flex", gap: "10px", marginTop: "12px" }}>
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Save Changes" : "Post"}
          </button>
          {editingId && (
            <button type="button" className="secondary-btn" onClick={stopEditing}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading && <p>Loading posts...</p>}
      {!loading && posts.length === 0 && <p>No posts yet. Write the first one.</p>}

      {posts.map((post) => {
        const isMine = post.author?._id === user?._id;

        return (
          <div className="page-card" key={post._id} style={{ marginTop: "16px" }}>
            <h3 style={{ overflowWrap: "anywhere" }}>{post.title}</h3>
            <p>
              <small>
                {post.author?.name || "Deleted user"} ({post.author?.role || "unknown"}),{" "}
                {new Date(post.createdAt).toLocaleString()}
                {post.updatedAt !== post.createdAt && " (edited)"}
              </small>
            </p>
            <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{post.text}</p>

            <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
              {isMine && (
                <button type="button" className="secondary-btn" onClick={() => startEditing(post)}>
                  Edit
                </button>
              )}
              {(isMine || user?.role === "admin") && (
                <button type="button" className="danger-btn" onClick={() => handleDelete(post)}>
                  Delete
                </button>
              )}
            </div>
          </div>
        );
      })}

      {totalPages > 1 && (
        <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "20px" }}>
          <button
            type="button"
            className="secondary-btn"
            disabled={page <= 1}
            onClick={() => loadPosts(page - 1)}
          >
            Newer
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="secondary-btn"
            disabled={page >= totalPages}
            onClick={() => loadPosts(page + 1)}
          >
            Older
          </button>
        </div>
      )}
    </div>
  );
};

export default Posts;
