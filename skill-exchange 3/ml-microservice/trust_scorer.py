"""
Trust Scorer: Calculates user trustworthiness (0-1)
Factors: Exchanges (30%), Response rate (35%), Acceptance rate (25%), Activity (10%)
"""


class TrustScorer:
    """Calculate trust score based on user behavior metrics"""
    
    def calculate_trust(self, successful_exchanges, response_rate, 
                       acceptance_rate, activity_days):
        """
        Calculate comprehensive trust score
        
        Args:
            successful_exchanges: Number of completed exchanges (0+)
            response_rate: Percentage of messages responded to (0-1)
            acceptance_rate: Percentage of offers accepted (0-1)
            activity_days: Days active in last 90 days (0-90)
        
        Returns:
            Dict with trust score, level, and breakdown
        """
        
        # Factor 1: Exchange Score (30%)
        # More exchanges = more trustworthy
        # Assume 10+ exchanges = maximum trust (1.0)
        exchange_score = min(successful_exchanges / 10, 1.0)
        
        # Factor 2: Response Rate (35%)
        # Directly use the provided rate (0-1)
        response_score = max(0, min(response_rate, 1.0))
        
        # Factor 3: Acceptance Rate (25%)
        # Directly use the provided rate (0-1)
        acceptance_score = max(0, min(acceptance_rate, 1.0))
        
        # Factor 4: Activity Score (10%)
        # Active for 90 days = 1.0, less = proportional
        activity_score = min(activity_days / 90, 1.0)
        
        # ============================================================================
        # FINAL CALCULATION: Weighted average
        # ============================================================================
        trust_score = (
            exchange_score * 0.30 +
            response_score * 0.35 +
            acceptance_score * 0.25 +
            activity_score * 0.10
        )
        
        # Clamp to 0-1 range
        trust_score = max(0, min(trust_score, 1.0))
        
        # ============================================================================
        # Determine Trust Level (with emoji badges)
        # ============================================================================
        if trust_score >= 0.85:
            level = "Highly Trusted ⭐⭐⭐"
            badge = "🏆"
        elif trust_score >= 0.70:
            level = "Trusted ⭐⭐"
            badge = "✅"
        elif trust_score >= 0.50:
            level = "Neutral ⭐"
            badge = "👤"
        else:
            level = "New User 👤"
            badge = "📍"
        
        # ============================================================================
        # Generate Recommendation
        # ============================================================================
        if trust_score > 0.75:
            recommendation = "✅ Safe to exchange - Established user"
        elif trust_score > 0.50:
            recommendation = "⚠️ Check profile before exchanging"
        else:
            recommendation = "📋 New user - Verify carefully"
        
        # ============================================================================
        # Return comprehensive result
        # ============================================================================
        return {
            'trust_score': round(trust_score, 2),
            'level': level,
            'badge': badge,
            'percentage': f"{int(trust_score * 100)}%",
            'factors': {
                'exchanges': {
                    'score': round(exchange_score, 2),
                    'value': int(successful_exchanges),
                    'max': 10
                },
                'response_rate': {
                    'score': round(response_score, 2),
                    'percentage': f"{int(response_rate * 100)}%"
                },
                'acceptance_rate': {
                    'score': round(acceptance_score, 2),
                    'percentage': f"{int(acceptance_rate * 100)}%"
                },
                'activity': {
                    'score': round(activity_score, 2),
                    'days': int(activity_days),
                    'max': 90
                }
            },
            'recommendation': recommendation,
            'risk_level': 'low' if trust_score > 0.7 else 'medium' if trust_score > 0.5 else 'high'
        }
    
    def trust_level_color(self, trust_score):
        """
        Get color indicator for UI display
        Returns: color code (red, yellow, green)
        """
        if trust_score >= 0.85:
            return 'green'  # Highly trusted
        elif trust_score >= 0.70:
            return 'lightgreen'  # Trusted
        elif trust_score >= 0.50:
            return 'yellow'  # Neutral
        else:
            return 'red'  # New/Low trust
    
    def get_trust_tier(self, trust_score):
        """
        Get tier name for sorting/filtering
        """
        if trust_score >= 0.85:
            return 'tier_1_elite'
        elif trust_score >= 0.70:
            return 'tier_2_trusted'
        elif trust_score >= 0.50:
            return 'tier_3_neutral'
        else:
            return 'tier_4_new'


# Test the scorer
if __name__ == '__main__':
    scorer = TrustScorer()
    
    print("\n" + "="*60)
    print("🧪 TRUST SCORER TEST CASES")
    print("="*60)
    
    # Test Case 1: Highly Trusted User
    print("\n📊 Test 1: Highly Trusted User")
    result1 = scorer.calculate_trust(
        successful_exchanges=15,
        response_rate=0.95,
        acceptance_rate=0.88,
        activity_days=85
    )
    print(f"Score: {result1['trust_score']} | Level: {result1['level']}")
    print(f"Recommendation: {result1['recommendation']}")
    
    # Test Case 2: Trusted User
    print("\n📊 Test 2: Trusted User")
    result2 = scorer.calculate_trust(
        successful_exchanges=8,
        response_rate=0.80,
        acceptance_rate=0.75,
        activity_days=60
    )
    print(f"Score: {result2['trust_score']} | Level: {result2['level']}")
    print(f"Recommendation: {result2['recommendation']}")
    
    # Test Case 3: New User
    print("\n📊 Test 3: New User")
    result3 = scorer.calculate_trust(
        successful_exchanges=1,
        response_rate=0.50,
        acceptance_rate=0.50,
        activity_days=5
    )
    print(f"Score: {result3['trust_score']} | Level: {result3['level']}")
    print(f"Recommendation: {result3['recommendation']}")
    
    # Test Case 4: Low Activity
    print("\n📊 Test 4: Low Activity/Reliability")
    result4 = scorer.calculate_trust(
        successful_exchanges=2,
        response_rate=0.30,
        acceptance_rate=0.40,
        activity_days=10
    )
    print(f"Score: {result4['trust_score']} | Level: {result4['level']}")
    print(f"Recommendation: {result4['recommendation']}")
