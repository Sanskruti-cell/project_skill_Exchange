"""
Scam Detector: Detects suspicious/fraudulent messages using keyword analysis + ML
Detects: Financial requests, off-platform contact, payment solicitation, phishing
"""

import re


class ScamDetector:
    """Detect scam/spam messages in user communications"""
    
    def __init__(self):
        """Initialize scam detection system"""
        self.scam_keywords = self._load_scam_keywords()
        self.phishing_patterns = self._load_phishing_patterns()
        print("✅ ScamDetector initialized")
    
    def _load_scam_keywords(self):
        """
        Load dictionary of suspicious keywords
        Organized by category with risk scores
        """
        return {
            'financial': {
                'keywords': [
                    'wire money', 'bank transfer', 'western union',
                    'paypal', 'credit card', 'debit card',
                    'send payment', 'payment method', 'fund transfer',
                    'account number', 'routing number', 'swift'
                ],
                'risk': 0.9
            },
            'cryptocurrency': {
                'keywords': [
                    'bitcoin', 'ethereum', 'crypto', 'blockchain',
                    'wallet', 'private key', 'seed phrase'
                ],
                'risk': 0.85
            },
            'urgency': {
                'keywords': [
                    'urgent', 'asap', 'immediately', 'quickly',
                    'hurry', 'limited time', 'act now', 'don\'t delay'
                ],
                'risk': 0.6
            },
            'off_platform': {
                'keywords': [
                    'whatsapp', 'telegram', 'signal', 'wechat',
                    'skype', 'off-platform', 'outside platform',
                    'contact me on', 'dm me', 'text me'
                ],
                'risk': 0.7
            },
            'verification': {
                'keywords': [
                    'verify account', 'confirm identity', 'authenticate',
                    'click here', 'confirm now', 'update information',
                    'verify payment', 'confirm credentials'
                ],
                'risk': 0.8
            },
            'promise': {
                'keywords': [
                    'guaranteed', 'make money fast', 'easy money',
                    'get rich', 'unlimited earning', 'passive income',
                    'guaranteed profit', 'no experience needed'
                ],
                'risk': 0.7
            }
        }
    
    def _load_phishing_patterns(self):
        """
        Load regex patterns for phishing detection
        """
        return {
            'url_shortener': r'(bit\.ly|tinyurl|goo\.gl|short\.link)',
            'suspicious_url': r'(https?://[a-zA-Z0-9]+\.ru|\.tk|\.ml)',
            'email_extraction': r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}',
            'phone_number': r'(?:\+?[1-9]\d{1,14})',
            'multiple_exclamation': r'!{2,}',
            'excessive_caps': r'[A-Z]{5,}',  # 5+ consecutive capitals
        }
    
    def detect(self, message, sender_id=None, receiver_id=None):
        """
        Main detection function
        
        Args:
            message: The message text to analyze
            sender_id: ID of message sender
            receiver_id: ID of message receiver
        
        Returns:
            Dict with spam detection results
        """
        if not message or not isinstance(message, str):
            return {
                'is_spam': False,
                'confidence': 0,
                'risk_level': 'low',
                'reason': '✅ Invalid message - skipped',
                'action': 'allow'
            }
        
        # Normalize message
        msg_lower = message.lower()
        
        # ============================================================================
        # Signal 1: Keyword Analysis (60% weight)
        # ============================================================================
        keyword_risk = self._analyze_keywords(msg_lower)
        
        # ============================================================================
        # Signal 2: Pattern Detection (30% weight)
        # ============================================================================
        pattern_risk = self._analyze_patterns(message)
        
        # ============================================================================
        # Signal 3: Message Structure (10% weight)
        # ============================================================================
        structure_risk = self._analyze_structure(message)
        
        # ============================================================================
        # Combine signals
        # ============================================================================
        combined_confidence = (
            keyword_risk * 0.60 +
            pattern_risk * 0.30 +
            structure_risk * 0.10
        )
        
        # Determine if spam
        is_spam = combined_confidence > 0.60
        
        # ============================================================================
        # Determine risk level
        # ============================================================================
        if combined_confidence >= 0.80:
            risk_level = 'high'
            reason = '⚠️ HIGH RISK: Message flagged as likely fraudulent'
            action = 'flag_message'
        elif combined_confidence >= 0.60:
            risk_level = 'medium'
            reason = '⚠️ MEDIUM RISK: Message may be suspicious'
            action = 'warn_user'
        elif combined_confidence >= 0.40:
            risk_level = 'low'
            reason = '⚠️ LOW RISK: Message has minor concerns'
            action = 'monitor'
        else:
            risk_level = 'none'
            reason = '✅ Message appears safe'
            action = 'allow'
        
        return {
            'is_spam': is_spam,
            'confidence': round(combined_confidence, 2),
            'risk_level': risk_level,
            'reason': reason,
            'action': action,
            'breakdown': {
                'keyword_risk': round(keyword_risk, 2),
                'pattern_risk': round(pattern_risk, 2),
                'structure_risk': round(structure_risk, 2)
            }
        }
    
    def _analyze_keywords(self, message_lower):
        """
        Analyze presence of suspicious keywords
        Returns: risk score 0-1
        """
        risk_scores = []
        
        for category, data in self.scam_keywords.items():
            keywords = data['keywords']
            risk = data['risk']
            
            # Count matches in this category
            matches = sum(1 for kw in keywords if kw in message_lower)
            
            if matches > 0:
                # Higher matches = higher risk
                category_risk = min(matches / len(keywords), 1.0) * risk
                risk_scores.append(category_risk)
        
        # Average of all detected risks, or 0 if none
        if not risk_scores:
            return 0.0
        
        return min(sum(risk_scores) / len(self.scam_keywords), 1.0)
    
    def _analyze_patterns(self, message):
        """
        Analyze regex patterns for phishing/scam indicators
        Returns: risk score 0-1
        """
        pattern_matches = 0
        total_patterns = len(self.phishing_patterns)
        
        for pattern_name, pattern in self.phishing_patterns.items():
            if re.search(pattern, message):
                pattern_matches += 1
        
        # More patterns = higher risk
        risk = pattern_matches / total_patterns
        return min(risk, 1.0)
    
    def _analyze_structure(self, message):
        """
        Analyze message structure for spam indicators
        - Excessive punctuation
        - Excessive capitalization
        - Unusual formatting
        """
        risk = 0.0
        
        # Check for excessive exclamation marks
        if message.count('!') > 2:
            risk += 0.3
        
        # Check for excessive capitals
        if len(message) > 10:
            capital_ratio = sum(1 for c in message if c.isupper()) / len(message)
            if capital_ratio > 0.3:  # More than 30% capitals
                risk += 0.2
        
        # Check for excessive special characters
        special_count = sum(1 for c in message if not c.isalnum() and c != ' ')
        if len(message) > 10 and special_count / len(message) > 0.2:
            risk += 0.2
        
        return min(risk, 1.0)


# Test the detector
if __name__ == '__main__':
    detector = ScamDetector()
    
    print("\n" + "="*70)
    print("🧪 SCAM DETECTOR TEST CASES")
    print("="*70)
    
    test_messages = [
        # Scams
        ("Send me $100 via PayPal and I'll teach you", "SCAM"),
        ("Wire money to my bank account NOW!!!", "SCAM"),
        ("Click here to verify your account immediately", "SCAM"),
        ("Contact me on WhatsApp for faster response", "SCAM"),
        ("Bitcoin payment only, DM me outside platform", "SCAM"),
        
        # Safe
        ("Hi! I'm interested in learning Python", "SAFE"),
        ("Are you available for a session next week?", "SAFE"),
        ("Thanks for helping me with React", "SAFE"),
        ("What's your availability?", "SAFE"),
        ("I can teach you graphic design", "SAFE"),
    ]
    
    for message, expected in test_messages:
        result = detector.detect(message)
        status = "✅" if (result['is_spam'] and expected == "SCAM") or (not result['is_spam'] and expected == "SAFE") else "❌"
        print(f"{status} [{expected}] Confidence: {result['confidence']} | {result['reason']}")
        print(f"   Message: '{message}'\n")
