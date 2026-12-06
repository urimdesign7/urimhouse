# Security Specification — 우림하우스 공방 Firestore Rules

## 1. Data Invariants
1. **UserProfile (`/users/{userId}`)**:
   - Every profile document is keyed strictly by the user's verified `request.auth.uid` and `uid == userId`.
   - No client can inject RBAC fields (`role`, `isAdmin`) into `/users/{userId}` (`hasOnly` enforces exact schema keys).
   - PII (`email`) is isolated so non-owners and non-admins cannot `get` or `list` another user's profile.
2. **AdminRole (`/admins/{adminUid}`)**:
   - Only verified bootstrapped admins (`urimdesign7@gmail.com`, `urimhouse@gmail.com` with `email_verified == true`) or existing `/admins/{uid}` documents may read, create, or delete admin role documents.
   - Non-admins cannot self-assign admin privileges.
3. **ClassInquiry (`/classInquiries/{inquiryId}`)**:
   - Creation requires an authenticated, email-verified user (`request.auth.token.email_verified == true`) with `authorUid == request.auth.uid`, `status == '문의 완료'`, and server-enforced timestamps (`createdAt == request.time`, `updatedAt == request.time`).
   - Users cannot set `adminMemo` on create.
   - Only the inquiry owner (`resource.data.authorUid == request.auth.uid`) or an admin (`isAdmin()`) can `get` or `list` inquiries.
   - Only an admin (`isAdmin()`) can update `status` or `adminMemo`, or delete an inquiry; once `status` reaches terminal `'수강 완료'` or `'취소'`, non-admins are blocked and only admins may correct state.
4. **BakeryProduct (`/products/{productId}`)**:
   - Publicly readable (`get`, `list`) because it contains zero PII.
   - Create, update, and delete are strictly restricted to `isAdmin()`.
5. **RecipeEntry (`/recipes/{recipeId}`)**:
   - Proprietary studio recipe records (`title`, `status`, `storage`, `cost`, `recommendedPrice`, `content`, `coverImage`).
   - All reads (`get`, `list`) and writes (`create`, `update`, `delete`) are strictly restricted to `isAdmin()`.
6. **AtelierBlogPost (`/blogPosts/{postId}`)**:
   - Atelier daily journal blog posts (`title`, `category`, `summary`, `content`, `coverImage`, `authorName`, `publishedDate`, `isPublished`, `sortOrder`).
   - Published posts (`isPublished == true`) are publicly readable (`get`, `list`); drafts (`isPublished == false`) and all writes (`create`, `update`, `delete`) are strictly restricted to `isAdmin()`, with `createdAt` immutable and `updatedAt == request.time`.
7. **SiteVisit (`/siteVisits/{visitId}`)**:
   - Privacy-safe storefront visit and traffic referrer logs (`visitDate`, `visitMonth`, `sourceCategory`, `referrerHost`, `referrerUrl`, `utmSource`, `utmMedium`, `utmCampaign`, `landingPath`, `deviceType`, `createdAt`). Contains zero PII.
   - Publicly append-only on `create` with strict schema/size/enum bounds and server-enforced `createdAt == request.time`. Updates are completely disabled (`allow update: if false;`), and all reads (`get`, `list`) and deletions (`delete`) are strictly restricted to `isAdmin()`.
8. **BlogMedia (`/blogMedia/{mediaId}`)**:
   - Compressed uploaded images (`dataUrl`, `mimeType`, `fileName`, `authorUid`, `createdAt`) referenced by `/blogPosts/{postId}`.
   - Only exact-ID `get` is publicly allowed so published posts render cleanly; `list`, `create` (`authorUid == request.auth.uid`, valid `data:image/(jpeg|webp|png);base64,...`), and `delete` are strictly restricted to `isAdmin()`, and `update` is disabled (`allow update: if false;`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Inquiry Create**: Create `/classInquiries/inq1` with `request.auth == null`.
2. **Unverified Email Admin Spoof**: Read `/classInquiries` with `email: 'urimdesign7@gmail.com'` and `email_verified: false`.
3. **Identity Spoofing on Inquiry Create**: Verified customer creates `/classInquiries/inq2` with `authorUid: 'other-uid'`.
4. **Status Shortcutting on Inquiry Create**: Verified customer creates `/classInquiries/inq3` with `status: '수업 확정'`.
5. **Shadow Field Injection on User Profile**: User writes `{ ..., isAdmin: true }` to `/users/{uid}`.
6. **Self-Assigned Admin Escalation**: Non-admin user attempts `setDoc` on `/admins/{uid}` with `role: 'admin'`.
7. **Cross-User PII Read**: Authenticated customer A attempts `get` on `/users/{customerB}` or `/classInquiries/{customerBInquiry}`.
8. **Blanket List Query Scraping**: Authenticated customer A executes `list` on `/classInquiries` without `where('authorUid', '==', uid)`.
9. **Client Timestamp Forgery**: User creates `/classInquiries/inq4` with a backdated `createdAt` not equal to `request.time`.
10. **Path Variable ID Poisoning**: User attempts write to `/classInquiries/` with a 500-char invalid ID containing `$` or `/`.
11. **Value Poisoning on Product Update**: Non-admin attempts to update `/products/pure-white-rice-cake` or admin attempts to write a 2KB `name`.
12. **Customer Status/AdminMemo Tampering**: Inquiry owner tries to update `status` to `'수업 확정'` or write `adminMemo`.
