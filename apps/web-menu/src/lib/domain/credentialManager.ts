/**
 * Staff Credential & Password Centralization Manager
 *
 * Provides cryptographically secure, high-entropy password generation,
 * readable diceware-style passphrases, strength validation, and audit formatting.
 */

export type StaffRole = 'owner' | 'manager' | 'waiter' | 'kitchen';

export interface CredentialAuditRecord {
	action: 'issue' | 'rotate' | 'revoke' | 'login_failed' | 'login_success';
	actorEmail: string;
	targetEmail: string;
	targetRole: StaffRole;
	summary: string;
	timestamp: number;
}

export interface PasswordStrengthResult {
	isValid: boolean;
	score: number; // 0-5
	feedback: string[];
}

const PASSPHRASE_WORDS = [
	'lotus', 'dragon', 'bamboo', 'dumpling', 'crispy', 'golden', 'steam', 'wok',
	'ginger', 'sesame', 'spring', 'jasmine', 'phoenix', 'lantern', 'velvet',
	'chili', 'fortune', 'noodles', 'peking', 'jade', 'sichuan', 'garden', 'pearl'
];

/**
 * Generate a cryptographically strong, high-entropy random password.
 */
export function generateHighEntropyPassword(length: number = 16): string {
	const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
	const bytes = new Uint8Array(length);
	crypto.getRandomValues(bytes);

	let result = '';
	for (let i = 0; i < length; i++) {
		result += charset[bytes[i] % charset.length];
	}

	// Guarantee at least 1 uppercase, 1 lowercase, 1 digit, and 1 special char
	const hasUpper = /[A-Z]/.test(result);
	const hasLower = /[a-z]/.test(result);
	const hasDigit = /[0-9]/.test(result);
	const hasSpecial = /[^A-Za-z0-9]/.test(result);

	if (!hasUpper || !hasLower || !hasDigit || !hasSpecial) {
		return generateHighEntropyPassword(length);
	}

	return result;
}

/**
 * Generate a memorable, human-friendly diceware passphrase (e.g. "lotus-crispy-842").
 */
export function generateReadablePassphrase(wordCount: number = 3): string {
	const words: string[] = [];
	const bytes = new Uint8Array(wordCount);
	crypto.getRandomValues(bytes);

	for (let i = 0; i < wordCount - 1; i++) {
		const wordIndex = bytes[i] % PASSPHRASE_WORDS.length;
		words.push(PASSPHRASE_WORDS[wordIndex]);
	}

	// Suffix with random 3-digit number
	const numSuffix = (bytes[wordCount - 1] % 900) + 100;
	words.push(String(numSuffix));

	return words.join('-');
}

/**
 * Validate password strength against OWASP baseline standards.
 */
export function validatePasswordStrength(password: string): PasswordStrengthResult {
	const feedback: string[] = [];
	let score = 0;

	if (!password || password.length < 8) {
		feedback.push('Password must be at least 8 characters long');
	} else {
		score += 1;
	}

	if (password.length >= 12) score += 1;
	if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
	if (/[0-9]/.test(password)) score += 1;
	if (/[^A-Za-z0-9]/.test(password)) score += 1;

	return {
		isValid: score >= 3 && password.length >= 8,
		score,
		feedback,
	};
}

/**
 * Format a human-readable and machine-verifiable credential audit entry.
 */
export function formatCredentialAuditRecord(data: {
	action: CredentialAuditRecord['action'];
	actorEmail: string;
	targetEmail: string;
	targetRole: StaffRole;
	timestamp: number;
}): CredentialAuditRecord {
	const verbs = {
		issue: 'Issued new credentials for',
		rotate: 'Rotated password for',
		revoke: 'Revoked access for',
		login_failed: 'Failed login attempt for',
		login_success: 'Successful login for',
	};

	const summary = `${verbs[data.action]} ${data.targetEmail} (${data.targetRole}) by ${data.actorEmail}`;

	return {
		...data,
		summary,
	};
}
