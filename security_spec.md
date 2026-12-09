# Security Specification — Diagnostic Work #2 (Firestore)

## Data Invariants
1. Every write requires an authenticated user with `request.auth.token.email_verified == true`.
2. Users cannot self-assign `role: 'teacher'` unless they are the bootstrapped teacher email (`dvdaydenko@gmail.com`) with `email_verified == true`.
3. `users/{userId}` contains PII (`email`) and may only be read by the document owner or a verified teacher.
4. Students can create `submissions/{submissionId}` only with `studentUid == request.auth.uid`, `status == 'pending_q12'`, `q12Score == 0`, `totalScore == autoScore`, empty grading fields, and `submittedAt == request.time`.
5. Students can read/list only their own submissions (`resource.data.studentUid == request.auth.uid`). Students can never update or delete submissions.
6. Only verified teachers can list all submissions, run AI/rubric grading updates on whitelisted grading keys (`affectedKeys().hasOnly(...)`), grant retakes by incrementing `users/{uid}.maxAttempts`, or delete submissions.
7. Every string and array field is bounded in size, every document ID matches `^[a-zA-Z0-9_\-]+$`, and immutable fields (`studentUid`, `submittedAt`, `id`, `variantId`, `attemptNumber`, `tabSwitchCount`, `awaySeconds`) cannot change on update.
8. Students can create at most `users/{uid}.maxAttempts` submissions (default 1), enforced via deterministic document ID `sub_{uid}_a{attemptNumber}` and `attemptNumber <= allowedAttemptsFor(request.auth.uid)`.

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/submissions/sub1` with `request.auth == null`.
2. **Self-Assigned Teacher Role or Extra Attempts**: Student creating `/users/{uid}` with `role: 'teacher'` or `maxAttempts: 3`, or updating their own `maxAttempts`.
3. **Spoofed Unverified Admin Email**: User with `email: 'dvdaydenko@gmail.com'` and `email_verified: false` attempting teacher read.
4. **Student PII Scraping**: Student A attempting `get` on `/users/studentB`.
5. **Student Gradebook Scraping**: Student A attempting `list` on `/submissions` without matching `studentUid == request.auth.uid`.
6. **Identity Spoofing or Second Attempt Bypass**: Student A creating `/submissions/sub_studentA_a2` when `maxAttempts == 1`, or using a random non-deterministic ID.
7. **Pre-Graded Submission Exploit**: Student creating `/submissions/sub_studentA_a1` with `status: 'graded'`, `q12Score: 3`, `totalScore: 12`.
8. **Shadow Field Injection**: Student creating `/submissions/sub_studentA_a1` with extra key `isAdminOverride: true`.
9. **Student Self-Grading Update**: Student updating their own submission's `q12Score`, `tabSwitchCount`, or `status`.
10. **ID Poisoning Attack**: Creating `/submissions/` with a 200-char or invalid-character ID.
11. **Value Poisoning / Oversized Payload**: Submitting `q12Answer` with 5000 characters (> 3000 max), `tabSwitchCount: -1`, or `awaySeconds: 99999`.
12. **Client Timestamp Forgery**: Creating a submission with a backdated `submittedAt` instead of `request.time`.
