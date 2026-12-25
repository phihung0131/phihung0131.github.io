# Working rules

- Use Node 24: `source ~/.nvm/nvm.sh && nvm use 24`.
- `docs/ARCHITECTURE.md` and `backend/contract` are the agreement between the parts. To change them, tell the owners of the other parts first.
- Edit only the folder you own. Dependencies are installed already. If one is missing, add it with a single `pnpm add` in your package.
- Simple, small files with clear names. No dead code, no speculative options, no `any`. Comments explain why, not what.
- No personal data, secrets or real content in the repository. Demo data is fictional and says so.
- Tests cover behaviour that could break: access control, publishing, privacy, rendering.
- Run independent checks at the same time, and keep each test run near one minute. Never skip a check to save time.
- Stop only processes that you started, by their id.
- Do not commit, push, deploy, or create anything online.
