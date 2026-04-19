# Security Specification - LINKUP

## Data Invariants
- Activities must have a valid creator (UID).
- Chats participants must be authenticated users.
- Messages senderId must match auth.uid.
- Public profiles are readable by everyone, but writable only by the owner.

## The Dirty Dozen Payloads (Target: Deny)
1. **The Hijacker**: Update `creatorId` on an activity to someone else.
2. **The Eavesdropper**: Read `/chats/{chatId}/messages` when `auth.uid` is not in `chats/{chatId}.participants`.
3. **The Impostor**: Create a message with `senderId` != `auth.uid`.
4. **The Vandal**: Delete or modify an activity created by another user.
5. **The Profile Spoofer**: Update `/users/{otherUid}/public/profile`.
6. **The Time Traveler**: Create an activity with `createdAt` set to a future or past date (must be `request.time`).
7. **The Infiltrator**: Add self to `chats/{chatId}.participants` without authorization.
8. **The Ghost Activity**: Create an activity without a required field like `location`.
9. **The Oversized Pack**: Send a message with `text.size() > 1000`.
10. **The Shadow Proposal**: Create a `friendshipProposal` in a chat you are not the owner of/participant in.
11. **The ID Poisoner**: Use an extremely long string as a `chatId` or `activityId`.
12. **The Status Hacker**: Close an activity that is already closed or not owned by you.

## Test Runner Plan
- Verify `create`, `update`, `delete` for `activities`.
- Verify `read` and `write` for `chats` and `messages`.
- Verify `public` profile access.
