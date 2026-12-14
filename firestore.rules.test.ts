/**
 * Security Rules Verification Spec for InternPilot AI
 * Covers the Dirty Dozen attack vectors against firestore.rules.
 */
export const dirtyDozenSecurityCases = [
  { name: 'Unauthenticated Profile Read', path: '/users/u1/profile/main', op: 'get', auth: null, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Read', path: '/users/u1/profile/main', op: 'get', auth: { uid: 'u2', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection on Profile', path: '/users/u1/profile/main', op: 'create', auth: { uid: 'u1', email_verified: true }, payload: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'UID Spoofing on Application', path: '/users/u2/applications/app1', op: 'create', auth: { uid: 'u2', email_verified: true }, payload: { uid: 'u1' }, expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Write', path: '/users/u1/profile/main', op: 'create', auth: { uid: 'u1', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'ID Poisoning', path: '/internships/' + 'x'.repeat(200), op: 'create', auth: { uid: 'u1', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Timestamp Forgery', path: '/users/u1/applications/app1', op: 'create', auth: { uid: 'u1', email_verified: true }, payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Immutable Field Tampering', path: '/users/u1/applications/app1', op: 'update', auth: { uid: 'u1', email_verified: true }, payload: { createdAt: '2026-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Array Overflow', path: '/users/u1/profile/main', op: 'update', auth: { uid: 'u1', email_verified: true }, payload: { skills: Array(60).fill('Python') }, expected: 'PERMISSION_DENIED' },
  { name: 'Invalid Enum Status', path: '/users/u1/applications/app1', op: 'update', auth: { uid: 'u1', email_verified: true }, payload: { status: 'InvalidStage' }, expected: 'PERMISSION_DENIED' },
  { name: 'Non-Owner Internship Tampering', path: '/internships/intern1', op: 'update', auth: { uid: 'u2', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Stipend Type Poisoning', path: '/internships/intern2', op: 'create', auth: { uid: 'u1', email_verified: true }, payload: { stipendAmount: 'invalid' }, expected: 'PERMISSION_DENIED' },
];
