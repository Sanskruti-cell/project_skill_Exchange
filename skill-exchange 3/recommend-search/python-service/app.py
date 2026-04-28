"""
SkillSwap – Recommendation & Semantic Search Service
=====================================================
Port: 5002  (matching service was on 5001, Node backend is on 8000)

Endpoints
---------
GET  /health      → confirm service is alive
POST /recommend   → content-based user + skill recommendations
POST /search      → semantic skill search using embeddings

Run
---
pip install -r requirements.txt
python app.py
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from sentence_transformers import SentenceTransformer
from typing import List, Optional
import numpy as np

# ── App & model setup ─────────────────────────────────────────────────────────

app = Flask(__name__)
CORS(app)

print("⏳ Loading sentence-transformer model (all-MiniLM-L6-v2) …")
model = SentenceTransformer("all-MiniLM-L6-v2")
print("✅ Model ready!\n")


# ─────────────────────────────────────────────────────────────────────────────
# Shared helpers
# ─────────────────────────────────────────────────────────────────────────────

def encode(texts: List[str]) -> np.ndarray:
    """
    Encode a list of strings to a 2-D normalised numpy array.
    Normalised → dot product == cosine similarity (cheaper to compute).
    """
    safe = [t if t and t.strip() else "no skills" for t in texts]
    return model.encode(safe, normalize_embeddings=True)


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    """Cosine similarity between two 1-D unit vectors → simple dot product."""
    return float(np.dot(a, b))


def skills_text(skills: List[str]) -> str:
    """Join a skill list into one string suitable for embedding."""
    return " ".join(skills) if skills else "no skills"


# ─────────────────────────────────────────────────────────────────────────────
# FEATURE 1 – /recommend
# Content-based filtering:
#   • User recommendations  – find users whose profile overlaps with yours
#   • Skill recommendations – suggest new skills based on what you already know
# ─────────────────────────────────────────────────────────────────────────────

# Skill clusters used to suggest "what to learn next"
# When you know skill A, we suggest related skills from the same cluster
SKILL_CLUSTERS: List[List[str]] = [
    ["Python", "Machine Learning", "Deep Learning", "Data Science",
     "TensorFlow", "PyTorch", "NumPy", "Pandas", "Scikit-learn"],

    ["JavaScript", "TypeScript", "React", "Vue.js", "Angular",
     "Node.js", "Express", "Next.js", "HTML", "CSS"],

    ["UI/UX Design", "Figma", "Adobe XD", "Sketch",
     "Graphic Design", "Illustrator", "Photoshop", "Canva"],

    ["Java", "Kotlin", "Android", "Spring Boot"],

    ["Swift", "iOS", "SwiftUI", "Xcode"],

    ["Flutter", "Dart", "React Native"],

    ["DevOps", "Docker", "Kubernetes", "CI/CD", "AWS", "GCP", "Azure", "Linux"],

    ["MongoDB", "PostgreSQL", "MySQL", "Redis", "Firebase", "SQL"],

    ["Cybersecurity", "Ethical Hacking", "Network Security"],

    ["Blockchain", "Solidity", "Web3"],

    ["Go", "Rust", "C++", "C#", "System Design"],

    ["Django", "Flask", "FastAPI"],

    ["SEO", "Digital Marketing", "Content Writing", "Social Media"],

    ["Data Analysis", "Tableau", "Power BI", "Excel"],

    ["Public Speaking", "Leadership", "Project Management"],

    ["Video Editing", "Photography", "Drawing", "Painting"],
]


def find_cluster(skill: str) -> Optional[List[str]]:
    """Return the cluster that contains this skill, or None."""
    low = skill.lower()
    for cluster in SKILL_CLUSTERS:
        if any(s.lower() == low for s in cluster):
            return cluster
    return None


def recommend_skills(
    skills_have: List[str],
    skills_want: List[str],
    top_n: int = 8,
) -> list[dict]:
    """
    Suggest skills the user does not yet have or want.

    Steps:
      1. For each skill the user has, find its cluster and collect
         cluster members the user doesn't know yet (frequency score).
      2. Boost those candidates semantically using what the user WANTS
         (so suggestions align with their goals).
      3. Return top-N with a plain-English reason.
    """
    known  = {s.lower() for s in (skills_have or [])}
    wanted = {s.lower() for s in (skills_want or [])}
    already_listed = known | wanted

    # Step 1 – cluster-based candidates
    freq: dict[str, float] = {}
    for skill in (skills_have or []):
        cluster = find_cluster(skill)
        if not cluster:
            continue
        for related in cluster:
            if related.lower() not in already_listed:
                freq[related] = freq.get(related, 0) + 1.0

    # Step 2 – semantic boost from wants
    if skills_want and freq:
        want_text  = skills_text(skills_want)
        cands      = list(freq.keys())
        vecs       = encode([want_text] + cands)
        want_vec   = vecs[0]
        cand_vecs  = vecs[1:]
        for i, skill in enumerate(cands):
            sim       = cosine(want_vec, cand_vecs[i])
            freq[skill] += sim * 2.0   # semantic alignment matters more

    # Fallback – nothing found, suggest popular skills
    if not freq:
        popular = [
            "Python", "React", "UI/UX Design", "Machine Learning",
            "Docker", "TypeScript", "SQL", "Figma",
        ]
        for sk in popular:
            if sk.lower() not in already_listed:
                freq[sk] = 0.5

    # Step 3 – rank and build result list
    ranked = sorted(freq.items(), key=lambda x: x[1], reverse=True)[:top_n]
    results = []
    for skill, score in ranked:
        cluster = find_cluster(skill)
        related_known = [s for s in (skills_have or []) if find_cluster(s) == cluster] if cluster else []
        if related_known:
            reason = f"Pairs well with your {related_known[0]} skills"
        elif skills_want:
            reason = f"Aligns with your goal to learn {skills_want[0]}"
        else:
            reason = "Popular on SkillSwap"

        results.append({
            "skill":      skill,
            "reason":     reason,
            "confidence": round(min(1.0, max(0.1, score / 5.0)), 3),
        })

    return results


def recommend_users(
    seeker: dict,
    candidates: List[dict],
    top_n: int = 10,
) -> list[dict]:
    """
    Content-based user recommendations.

    For each candidate we compute a bidirectional score:
      forward  = similarity(seeker wants, candidate teaches)  — 60 %
      backward = similarity(seeker teaches, candidate wants)  — 40 %

    This rewards mutual exchange potential.
    """
    if not candidates:
        return []

    seeker_want = skills_text(seeker.get("skillsWant", []))
    seeker_have = skills_text(seeker.get("skillsHave", []))

    results = []
    for cand in candidates:
        if cand.get("email") == seeker.get("email"):
            continue

        cand_have = skills_text(cand.get("skillsHave", []))
        cand_want = skills_text(cand.get("skillsWant", []))

        vecs = encode([seeker_want, seeker_have, cand_have, cand_want])
        fwd  = cosine(vecs[0], vecs[2])   # seeker wants ↔ cand teaches
        bwd  = cosine(vecs[1], vecs[3])   # seeker teaches ↔ cand wants

        combined = fwd * 0.6 + bwd * 0.4
        score    = round(min(100.0, max(0.0, (combined + 1) / 2 * 100)), 1)

        # Build a human-readable reason
        exact_overlap = [
            s for s in (cand.get("skillsHave") or [])
            if any(s.lower() == w.lower() for w in (seeker.get("skillsWant") or []))
        ]
        if exact_overlap:
            reason = f"Can teach you: {', '.join(exact_overlap[:2])}"
        elif bwd > fwd:
            reason = "Wants to learn what you already know"
        else:
            reason = "Strong skill alignment"

        results.append({
            # Pass through all MongoDB fields so Node.js can forward them
            "_id":          cand.get("_id", ""),
            "email":        cand.get("email", ""),
            "name":         cand.get("name", ""),
            "avatar":       cand.get("avatar"),
            "bio":          cand.get("bio", ""),
            "experience":   cand.get("experience", "beginner"),
            "level":        cand.get("level", "Intermediate"),
            "availability": cand.get("availability", "Flexible"),
            "skillsHave":   cand.get("skillsHave", []),
            "skillsWant":   cand.get("skillsWant", []),
            # Recommendation fields
            "score":        score,
            "reason":       reason,
        })

    results.sort(key=lambda r: r["score"], reverse=True)
    return results[:top_n]


# ─────────────────────────────────────────────────────────────────────────────
# FEATURE 2 – /search
# Semantic search using sentence-transformer embeddings.
# "frontend" → React, Vue, CSS, HTML, Angular …
# ─────────────────────────────────────────────────────────────────────────────

# Default catalogue – mirrors dummyData.js allSkills exactly
DEFAULT_CATALOGUE = [
    "Python", "JavaScript", "React", "Vue.js", "Angular", "Node.js", "Express",
    "Django", "Flask", "FastAPI", "Java", "C++", "C#", "Go", "Rust", "TypeScript",
    "Machine Learning", "Deep Learning", "Data Science", "Data Structures",
    "Algorithms", "System Design", "DevOps", "Docker", "Kubernetes", "AWS", "GCP",
    "Azure", "Firebase", "MongoDB", "PostgreSQL", "MySQL", "Redis",
    "UI/UX Design", "Figma", "Adobe XD", "Photoshop", "Illustrator",
    "Flutter", "React Native", "SwiftUI", "Android", "iOS",
    "Blockchain", "Solidity", "Web3", "Cybersecurity", "Ethical Hacking",
    "Graphic Design", "Video Editing", "Content Writing", "SEO", "Digital Marketing",
    "Excel", "PowerPoint", "Tableau", "Power BI", "Canva", "Photography",
    "Spanish", "French", "German", "Japanese", "Hindi", "Public Speaking",
    "Piano", "Guitar", "Music Production", "Drawing", "Painting",
    "HTML", "CSS", "Tailwind CSS", "Next.js", "Kotlin", "Swift",
    "SQL", "Dart", "Ruby", "PHP", "Scala", "Haskell",
]


def semantic_search(
    query: str,
    catalogue: Optional[List[str]],
    top_n: int = 10,
    min_score: float = 20.0,
) -> list[dict]:
    """
    Encode the query + every skill into embedding space,
    then rank by cosine similarity.

    min_score filters out truly irrelevant results so we don't
    show "Photography" when someone searches "DevOps".
    """
    skills = catalogue if catalogue else DEFAULT_CATALOGUE
    if not query or not query.strip():
        return []

    # Encode query + all skills in ONE batch (efficient)
    all_texts = [query] + skills
    vecs      = encode(all_texts)
    query_vec = vecs[0]
    skill_vecs= vecs[1:]

    results = []
    for i, skill in enumerate(skills):
        raw   = cosine(query_vec, skill_vecs[i])
        score = round((raw + 1) / 2 * 100, 1)   # normalise to 0-100

        if score < min_score:
            continue

        relevance = "high" if score >= 70 else "medium" if score >= 45 else "low"
        results.append({
            "skill":     skill,
            "score":     score,
            "relevance": relevance,
        })

    results.sort(key=lambda r: r["score"], reverse=True)
    return results[:top_n]


# ─────────────────────────────────────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "SkillSwap Recommend & Search",
        "model": "all-MiniLM-L6-v2",
        "endpoints": ["/health", "/recommend", "/search"],
    })


@app.post("/recommend")
def recommend():
    """
    POST /recommend
    ---------------
    Request body:
    {
      "currentUser": {
        "email":      "user@example.com",
        "skillsHave": ["Python", "React"],
        "skillsWant": ["Figma", "DevOps"]
      },
      "otherUsers": [
        {
          "_id":       "mongo_id",
          "email":     "priya@example.com",
          "name":      "Priya",
          "skillsHave":["Figma", "Adobe XD"],
          "skillsWant":["Python"],
          ...
        }
      ],
      "topN": 6
    }

    Response:
    {
      "recommendedUsers": [
        {
          "_id": "...", "name": "Priya", "score": 84.2,
          "reason": "Can teach you: Figma", "skillsHave": [...], ...
        }
      ],
      "recommendedSkills": [
        { "skill": "Adobe XD", "reason": "Pairs well with your Figma skills", "confidence": 0.72 }
      ]
    }
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "JSON body required"}), 400

    current  = data.get("currentUser", {})
    others   = data.get("otherUsers",  [])
    top_n    = int(data.get("topN", 6))

    if not current.get("email"):
        return jsonify({"error": "currentUser.email is required"}), 400

    rec_users  = recommend_users(current, others, top_n)
    rec_skills = recommend_skills(
        current.get("skillsHave", []),
        current.get("skillsWant", []),
        top_n,
    )

    return jsonify({
        "recommendedUsers":  rec_users,
        "recommendedSkills": rec_skills,
        "currentUserEmail":  current.get("email"),
    })


@app.post("/search")
def search():
    """
    POST /search
    ------------
    Request body:
    {
      "query":     "frontend developer",
      "catalogue": ["React", "Python", "Figma", ...],   // optional
      "topN":      10
    }

    Response:
    {
      "results": [
        { "skill": "React",      "score": 82.4, "relevance": "high"   },
        { "skill": "Vue.js",     "score": 74.1, "relevance": "high"   },
        { "skill": "HTML",       "score": 68.3, "relevance": "medium" },
        { "skill": "TypeScript", "score": 61.0, "relevance": "medium" }
      ],
      "query": "frontend developer",
      "total": 4
    }
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "JSON body required"}), 400

    query     = data.get("query", "").strip()
    catalogue = data.get("catalogue")   # None → use DEFAULT_CATALOGUE
    top_n     = int(data.get("topN", 10))

    if not query:
        return jsonify({"error": "query field is required"}), 400

    results = semantic_search(query, catalogue, top_n)

    return jsonify({
        "results": results,
        "query":   query,
        "total":   len(results),
    })


# Also support GET for quick browser testing
@app.get("/search")
def search_get():
    """GET /search?q=frontend&topN=10"""
    query  = request.args.get("q", "").strip()
    top_n  = int(request.args.get("topN", 10))
    if not query:
        return jsonify({"error": "q parameter required"}), 400
    results = semantic_search(query, None, top_n)
    return jsonify({"results": results, "query": query, "total": len(results)})


# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("🚀 SkillSwap Recommend & Search Service")
    print("   http://localhost:5002")
    print("   POST /recommend")
    print("   POST /search")
    print("   GET  /health\n")
    app.run(host="0.0.0.0", port=5002, debug=False)
