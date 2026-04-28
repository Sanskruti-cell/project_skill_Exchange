"""
Hybrid Matcher: Combines multiple signals for better user matching
Signals: Semantic similarity (40%), Interaction (30%), Trust (20%), Skill match (10%)
"""

import numpy as np
from sklearn.preprocessing import MinMaxScaler


class HybridMatcher:
    def __init__(self):
        """Initialize the hybrid matching engine"""
        self.scaler = MinMaxScaler()
        print("✅ HybridMatcher initialized")
    
    def calculate_hybrid_score(self, user_id, target_skills, user_history, candidates):
        """
        Calculate hybrid match scores for all candidates
        
        Args:
            user_id: ID of the user searching
            target_skills: Skills user wants to learn
            user_history: User's interaction history
            candidates: List of candidate users with their info
        
        Returns:
            Dict with ranked scores and explanations
        """
        results = []
        
        for candidate in candidates:
            # Signal 1: Semantic Similarity (40%)
            semantic_score = self._semantic_similarity(
                target_skills,
                candidate.get('skills', [])
            )
            
            # Signal 2: Interaction Score (30%)
            interaction_score = self._interaction_score(user_history)
            
            # Signal 3: Trust Score (20%)
            trust_score = candidate.get('trust_score', 0.5)
            
            # Signal 4: Skill Match Score (10%)
            skill_match = self._skill_match(
                target_skills,
                candidate.get('skills', [])
            )
            
            # Weighted combination
            final_score = (
                semantic_score * 0.40 +
                interaction_score * 0.30 +
                trust_score * 0.20 +
                skill_match * 0.10
            )
            
            # Generate human-readable explanation
            reason = self._generate_reason(semantic_score, trust_score, skill_match)
            
            results.append({
                'candidate_id': candidate.get('id'),
                'score': round(final_score, 3),
                'breakdown': {
                    'semantic': round(semantic_score, 3),
                    'interaction': round(interaction_score, 3),
                    'trust': round(trust_score, 3),
                    'skill_match': round(skill_match, 3)
                },
                'reason': reason
            })
        
        # Sort by score (highest first)
        results.sort(key=lambda x: x['score'], reverse=True)
        
        return {
            'scores': results,
            'top_match': results[0]['candidate_id'] if results else None,
            'top_score': results[0]['score'] if results else 0,
            'total_candidates': len(results)
        }
    
    def _semantic_similarity(self, target_skills, candidate_skills):
        """
        Calculate semantic similarity between skill sets
        For simplicity: use Jaccard similarity (0-1)
        
        Production: Use sentence-transformers for embeddings
        """
        if not target_skills or not candidate_skills:
            return 0.5
        
        target_set = set(s.lower().strip() for s in target_skills)
        candidate_set = set(s.lower().strip() for s in candidate_skills)
        
        if not target_set and not candidate_set:
            return 0.5
        
        intersection = len(target_set & candidate_set)
        union = len(target_set | candidate_set)
        
        # Jaccard similarity
        similarity = intersection / union if union > 0 else 0
        
        return min(similarity + 0.2, 1.0)  # Slightly boost
    
    def _interaction_score(self, user_history):
        """
        Calculate score based on user's activity level
        More messages + more connections = higher engagement
        """
        if not user_history:
            return 0.5
        
        messages = user_history.get('messages', 0)
        connections = user_history.get('connections', 0)
        
        # Activity level (normalize to 0-1)
        total_activity = min((messages + connections) / 20, 1.0)
        
        return total_activity
    
    def _skill_match(self, target_skills, candidate_skills):
        """
        Calculate skill match using Jaccard similarity
        """
        if not target_skills or not candidate_skills:
            return 0.5
        
        target_set = set(s.lower().strip() for s in target_skills)
        candidate_set = set(s.lower().strip() for s in candidate_skills)
        
        intersection = len(target_set & candidate_set)
        union = len(target_set | candidate_set)
        
        return intersection / union if union > 0 else 0
    
    def _generate_reason(self, semantic_score, trust_score, skill_match):
        """
        Generate human-readable explanation for the score
        """
        if semantic_score > 0.8 and trust_score > 0.7:
            return "⭐ Excellent match - High skill compatibility + Trusted user"
        elif semantic_score > 0.75:
            return "✅ Very good match - Strong skill alignment"
        elif trust_score > 0.8:
            return "🤝 Reliable expert - Strong track record"
        elif skill_match > 0.6:
            return "👥 Good match - Relevant skills available"
        else:
            return "💡 Potential match - Could be compatible"


# Test the matcher
if __name__ == '__main__':
    matcher = HybridMatcher()
    
    # Test data
    test_input = {
        'user_id': 'user_123',
        'target_skills': ['Python', 'React'],
        'user_history': {'messages': 10, 'connections': 3},
        'candidates': [
            {'id': 'cand_1', 'skills': ['Python', 'React'], 'trust_score': 0.9},
            {'id': 'cand_2', 'skills': ['Python'], 'trust_score': 0.6},
            {'id': 'cand_3', 'skills': ['JavaScript'], 'trust_score': 0.95},
        ]
    }
    
    result = matcher.calculate_hybrid_score(**test_input)
    print("\n🎯 Matching Results:")
    for score in result['scores']:
        print(f"  {score['candidate_id']}: {score['score']} - {score['reason']}")
