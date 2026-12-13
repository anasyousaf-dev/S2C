# Working together

The owner creates the GitHub repository and invites the backend developer. Keep main stable. Start from an updated main, use a branch such as feature/rider-offers or feature/assignment-api and open a focused pull request. Document contracts, migration needs, edge cases and test evidence. Request review from the other developer for any shared contract or policy change. Merge after checks pass.

Use npm ci from the root. Commit package-lock.json when dependencies change. Run npm run format, npm run lint, npm run check, npm test and npm run build. Never commit generated dependencies, real fixtures, IDs, bank details, credentials, environment files or signing material. The backend directory belongs to the backend developer.
