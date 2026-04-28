"""
ML Microservice for Skill Exchange
Provides: Hybrid Matching, Trust Scoring, Scam Detection
Run: python app.py
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from dotenv import load_dotenv

# Import AI models
from hybrid_matcher import HybridMatcher
from trust_scorer import TrustScorer
from scam_detector import ScamDetector

load_dotenv()

app = Flask(__name__)
CORS(app)

# Initialize ML models
matcher = HybridMatcher()
trust_scorer = TrustScorer()
scam_detector = ScamDetector()

print("✅ ML Models loaded successfully")


# ============================================================================
# API 1: HYBRID MATCHING - Returns ranked user matches
# ============================================================================

@app.route('/hybrid-match', methods=['POST'])
def hybrid_match():
    """
    Hybrid matching combining semantic similarity, trust, interaction, and skill match
    
    REQUEST EXAMPLE:
    {
        "user_id": "123",
        "target_skills": ["Python", "React"],
        "user_history": {"messages": 5, "connections": 2},
        "candidates": [
            {"id": "456", "skills": ["Python"], "trust_score": 0.85}
        ]
    }
    
    RESPONSE EXAMPLE:
    {
        "scores": [
            {
                "candidate_id": "456",
                "score": 0.85,
                "breakdown": {...},
                "reason": "⭐ Excellent match"
            }
        ],
        "top_match": "456"
    }
    """
    try:
        data = request.json
        
        # Validate input
        if not data.get('user_id') or not data.get('candidates'):
            return jsonify({
                'error': 'Missing required fields: user_id, candidates',
                'status': 'error'
            }), 400
        
        results = matcher.calculate_hybrid_score(
            user_id=data['user_id'],
            target_skills=data.get('target_skills', []),
            user_history=data.get('user_history', {}),
            candidates=data['candidates']
        )
        
        return jsonify({
            'status': 'success',
            'data': results,
            'source': 'hybrid_matcher_v1'
        }), 200
        
    except Exception as e:
        print(f"❌ Error in hybrid_match: {str(e)}")
        return jsonify({
            'error': str(e),
            'status': 'error'
        }), 500


# ============================================================================
# API 2: TRUST SCORING - Calculate user trustworthiness
# ============================================================================

@app.route('/trust-score', methods=['POST'])
def trust_score():
    """
    Calculate trust score (0-1) based on user behavior
    
    REQUEST EXAMPLE:
    {
        "user_id": "123",
        "successful_exchanges": 5,
        "response_rate": 0.95,
        "acceptance_rate": 0.80,
        "activity_days": 30
    }
    
    RESPONSE EXAMPLE:
    {
        "trust_score": 0.87,
        "level": "Trusted ⭐⭐",
        "percentage": "87%",
        "factors": {...},
        "recommendation": "Safe to exchange"
    }
    """
    try:
        data = request.json
        
        if not data:
            return jsonify({
                'error': 'Request body required',
                'status': 'error'
            }), 400
        
        score = trust_scorer.calculate_trust(
            successful_exchanges=data.get('successful_exchanges', 0),
            response_rate=data.get('response_rate', 0.5),
            acceptance_rate=data.get('acceptance_rate', 0.5),
            activity_days=data.get('activity_days', 0)
        )
        
        return jsonify({
            'status': 'success',
            'data': score
        }), 200
        
    except Exception as e:
        print(f"❌ Error in trust_score: {str(e)}")
        return jsonify({
            'error': str(e),
            'status': 'error'
        }), 500


# ============================================================================
# API 3: SCAM DETECTION - Detect fraudulent messages
# ============================================================================

@app.route('/detect-scam', methods=['POST'])
def detect_scam():
    """
    Detect spam/scam messages using NLP
    
    REQUEST EXAMPLE:
    {
        "message": "Send me money to unlock premium",
        "sender_id": "123",
        "receiver_id": "456"
    }
    
    RESPONSE EXAMPLE:
    {
        "is_spam": true,
        "confidence": 0.92,
        "risk_level": "high",
        "reason": "⚠️ High risk of fraudulent activity"
    }
    """
    try:
        data = request.json
        
        if not data.get('message'):
            return jsonify({
                'error': 'Message field required',
                'status': 'error'
            }), 400
        
        detection = scam_detector.detect(
            message=data['message'],
            sender_id=data.get('sender_id'),
            receiver_id=data.get('receiver_id')
        )
        
        return jsonify({
            'status': 'success',
            'data': detection
        }), 200
        
    except Exception as e:
        print(f"❌ Error in detect_scam: {str(e)}")
        return jsonify({
            'error': str(e),
            'status': 'error'
        }), 500


# ============================================================================
# HEALTH CHECK - Verify service is running
# ============================================================================

@app.route('/health', methods=['GET'])
def health():
    """Check if ML service is running"""
    return jsonify({
        'status': 'active',
        'service': 'ML Microservice',
        'version': '1.0',
        'features': ['hybrid-match', 'trust-score', 'detect-scam']
    }), 200


# ============================================================================
# ERROR HANDLERS
# ============================================================================

@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'error': 'Endpoint not found',
        'available': ['/health', '/hybrid-match', '/trust-score', '/detect-scam']
    }), 404


@app.errorhandler(500)
def server_error(error):
    return jsonify({
        'error': 'Internal server error',
        'status': 'error'
    }), 500


# ============================================================================
# START SERVICE
# ============================================================================

if __name__ == '__main__':
    port = int(os.getenv('ML_PORT', 5000))
    debug = os.getenv('FLASK_ENV') == 'development'
    
    print(f"""
    ╔═══════════════════════════════════════╗
    ║   🚀 ML MICROSERVICE STARTING         ║
    ║   Port: {port}                            ║
    ║   Debug: {debug}                           ║
    ║   Endpoints:                          ║
    ║   • POST /hybrid-match                ║
    ║   • POST /trust-score                 ║
    ║   • POST /detect-scam                 ║
    ║   • GET  /health                      ║
    ╚═══════════════════════════════════════╝
    """)
    
    app.run(
        host='0.0.0.0',
        port=port,
        debug=debug
    )
