"""
SkillSwap Smart Matching Service
=================================
Flask microservice that uses sentence-transformers to do
SEMANTIC skill matching — understands meaning, not just keywords.

Example: user wants "frontend dev"
  → matches React, Vue, Angular, HTML/CSS  (even without exact keyword)

Port: 5001  (your Node backend is on 8000 — no conflict)

Run:
  pip install -r requirements.txt
  python app.py
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from sentence_transformers import SentenceTransformer
import numpy as np

# ─── App setup ────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)   # allow calls from your Node.js backend

# ─── Load model ONCE at startup ───────────────────────────────────────────────
# First run downloads ~80 MB to ~/.cache/huggingface  — then it's instant
print("⏳ Loading sentence-transformer model...")
model = SentenceTransformer("all-MiniLM-L6-v2")
print("✅ Model loaded — ready to match skills!")


# ─── Helper functions ─────────────────────────────────────────────────────────

def skills_to_text(skills: list[str]) -> str:
    """
    Join a list of skills into one string for embedding.
    e.g. ["React", "Node.js", "CSS"]  →  "React Node.js CSS"
    Empty list → "no skills listed"  (avoids zero vectors)
    """
    if not skills:
        return "no skills listed"
    return " ".join(skills)


def cosine_similarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    """
    Cosine similarity between two vectors.
    encode() already normalises to unit length, so this is just dot product.
    Returns a value between -1 and 1 (practically 0 to 1 for skill text).
    """
    return float(np.dot(vec_a, vec_b))


def compute_match_score(
    seeker_want_vec: np.ndarray,
    seeker_have_vec: np.ndarray,
    candidate_have_vec: np.ndarray,
    candidate_want_vec: np.ndarray,
) -> float:
    """
    Bidirectional match score between seeker and one candidate.

    Two dimensions:
      forward  — how well candidate's skills cover what seeker wants to learn  (60%)
      backward — how well seeker's skills cover what candidate wants to learn  (40%)

    Returns 0-100 score.
    """
    forward  = cosine_similarity(seeker_want_vec,  candidate_have_vec)
    backward = cosine_similarity(seeker_have_vec,  candidate_want_vec)

    # Weighted combination: we care more about "can they teach me" than "can I teach them"
    combined = forward * 0.60 + backward * 0.40

    # Normalise from [-1, 1] → [0, 100]
    score = (combined + 1.0) / 2.0 * 100.0
    return round(min(100.0, max(0.0, score)), 1)


def build_reasons(seeker_wants: list, cand_has: list, cand_wants: list, seeker_has: list) -> list[str]:
    """Build human-readable reason strings for why two users matched."""
    reasons = []

    # Exact overlaps (case-insensitive)
    seeker_want_low = {s.lower() for s in seeker_wants}
    seeker_have_low = {s.lower() for s in seeker_has}
    teach_you       = [s for s in cand_has   if s.lower() in seeker_want_low]
    you_teach       = [s for s in cand_wants if s.lower() in seeker_have_low]

    if teach_you:
        reasons.append(f"Can teach you: {', '.join(teach_you[:3])}")
    if you_teach:
        reasons.append(f"You can teach: {', '.join(you_teach[:3])}")
    if not reasons:
        reasons.append("Strong semantic skill alignment")

    return reasons


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    """Quick health check — call this to confirm the service is alive."""
    return jsonify({"status": "ok", "service": "SkillSwap Matching", "model": "all-MiniLM-L6-v2"})


@app.post("/match")
def match():
    """
    POST /match
    -----------
    Find the top N semantically best matches for a given user.

    Request body (JSON):
    {
      "seeker": {
        "email": "user@example.com",
        "skillsHave": ["Python", "React"],
        "skillsWant": ["Figma", "UI/UX Design"]
      },
      "candidates": [
        {
          "email": "other@example.com",
          "name": "Priya",
          "_id": "mongo_object_id",
          "skillsHave": ["Figma", "Adobe XD"],
          "skillsWant": ["Python"],
          "bio": "Designer who wants to learn coding",
          "experience": "intermediate",
          "availability": "Weekends",
          "avatar": "https://..."
        },
        ...more users...
      ],
      "top_n": 10
    }

    Response (JSON):
    {
      "matches": [
        {
          "email": "other@example.com",
          "name": "Priya",
          "_id": "mongo_object_id",
          "score": 87.4,
          "reasons": ["Can teach you: Figma, Adobe XD", "You can teach: Python"],
          "skillOverlap": ["Figma"],
          "youTeachThem": ["Python"],
          "avatar": "https://...",
          "bio": "Designer who wants to learn coding",
          "experience": "intermediate",
          "availability": "Weekends"
        },
        ...
      ],
      "total_candidates": 15,
      "seeker_email": "user@example.com"
    }
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Request body must be JSON"}), 400

    seeker     = data.get("seeker", {})
    candidates = data.get("candidates", [])
    top_n      = int(data.get("top_n", 10))

    # Validate
    if not seeker.get("email"):
        return jsonify({"error": "seeker.email is required"}), 400
    if not candidates:
        return jsonify({"matches": [], "total_candidates": 0, "seeker_email": seeker.get("email")}), 200

    # Build seeker text representations
    seeker_want_text = skills_to_text(seeker.get("skillsWant", []))
    seeker_have_text = skills_to_text(seeker.get("skillsHave", []))

    # Build candidate text representations (batch for efficiency)
    cand_have_texts = [skills_to_text(c.get("skillsHave", [])) for c in candidates]
    cand_want_texts = [skills_to_text(c.get("skillsWant", [])) for c in candidates]

    # Encode all texts in ONE batch call (much faster than one-by-one)
    all_texts = [seeker_want_text, seeker_have_text] + cand_have_texts + cand_want_texts
    all_vecs  = model.encode(all_texts, normalize_embeddings=True)

    seeker_want_vec = all_vecs[0]
    seeker_have_vec = all_vecs[1]
    n               = len(candidates)
    cand_have_vecs  = all_vecs[2 : 2 + n]
    cand_want_vecs  = all_vecs[2 + n :]

    # Score each candidate
    results = []
    for i, cand in enumerate(candidates):
        # Skip self
        if cand.get("email") == seeker.get("email"):
            continue

        score = compute_match_score(
            seeker_want_vec,
            seeker_have_vec,
            cand_have_vecs[i],
            cand_want_vecs[i],
        )

        reasons = build_reasons(
            seeker.get("skillsWant", []),
            cand.get("skillsHave", []),
            cand.get("skillsWant", []),
            seeker.get("skillsHave", []),
        )

        # Exact overlaps for display
        seeker_want_low = {s.lower() for s in seeker.get("skillsWant", [])}
        seeker_have_low = {s.lower() for s in seeker.get("skillsHave", [])}
        skill_overlap   = [s for s in cand.get("skillsHave", []) if s.lower() in seeker_want_low]
        you_teach_them  = [s for s in cand.get("skillsWant",  []) if s.lower() in seeker_have_low]

        results.append({
            # Pass through all MongoDB fields so Node.js can use them directly
            "_id":          cand.get("_id", ""),
            "email":        cand.get("email", ""),
            "name":         cand.get("name", cand.get("email", "")),
            "avatar":       cand.get("avatar"),
            "bio":          cand.get("bio", ""),
            "experience":   cand.get("experience", "beginner"),
            "level":        cand.get("level", "Intermediate"),
            "availability": cand.get("availability", "Flexible"),
            "skillsHave":   cand.get("skillsHave", []),
            "skillsWant":   cand.get("skillsWant", []),
            # AI-computed fields
            "score":        score,
            "reasons":      reasons,
            "skillOverlap": skill_overlap,
            "youTeachThem": you_teach_them,
        })

    # Sort by score descending, take top N
    results.sort(key=lambda r: r["score"], reverse=True)
    top_matches = results[:top_n]

    return jsonify({
        "matches":           top_matches,
        "total_candidates":  len(candidates),
        "seeker_email":      seeker.get("email"),
    })


# ─── Run ──────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("\n🚀 SkillSwap ML Service starting on http://localhost:5001")
    print("   Endpoints:")
    print("   GET  /health  → health check")
    print("   POST /match   → semantic user matching\n")
    app.run(host="0.0.0.0", port=5001, debug=False)
