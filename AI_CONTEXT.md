# Fixora — AI / Vibe Coding Context

Use this file as project context when asking an AI coding assistant (ChatGPT, Copilot Chat, Cursor, etc.) to extend Fixora.

## Product intent

Fixora is a friendly, trustworthy community issue-management tool. It should feel like a helpful neighborhood operations workspace—not a government portal, enterprise ERP, or generic admin template.

## Visual direction (keep consistent)

- **Primary:** forest green (`#315b45` / `#244432`)
- **Canvas:** warm ivory (`#f6f5ef`)
- **Surface:** soft white (`#fffefa`)
- **Emergency accent:** coral (`#d66d55`)
- **Secondary accent:** muted amber (`#bd883e`)
- Do not introduce a blue theme or blue primary buttons.
- Use generous spacing, rounded but restrained surfaces, subtle borders, clear typography, and friendly microcopy.
- The app must remain responsive and usable on smaller mobile screens.
- Use icons from `lucide-react` when an icon improves clarity. Avoid decorative icon overload.

## Architecture rules

- Frontend: React + Vite in `client/`.
- API: Express in `server/src/index.js`.
- Local starter persistence: JSON store in `server/src/store.js`.
- Real-time refresh: Socket.IO. Emit a generic `refresh` event after successful mutations; clients re-fetch only their own authorized data.
- Authentication: JWT. Passwords are hashed with bcryptjs.
- Authorization: enforce permissions on the server. Never rely only on hiding frontend controls.
- Role scopes: residents = own complaints; moderators = assigned area; department staff = assigned department; workers = assigned tasks; emergency coordinators = critical/safety records; admins = all records.
- New public registrations must always receive the `resident` role. Never accept a role from the public registration form.
- Any new complaint mutation should add an activity-history record and appropriate notifications/audit data.
- Do not return password hashes or unrestricted private data from APIs.
- Uploaded files must be validated and served through authenticated routes.

## UX rules

- Always show meaningful empty, loading, success, and error states.
- Prefer clear, plain-language labels over technical terms.
- Critical incidents must be visually distinct and must not be mixed into routine maintenance flows.
- Never imply that Fixora itself dispatches official emergency services. The UI must remind users to contact official services for immediate danger.
- Make keyboard navigation and readable contrast a priority.

## Suggested prompt for future changes

> You are extending Fixora, a React + Express community complaint-management starter. Read `AI_CONTEXT.md` and `README.md` first. Preserve the forest-green / warm-ivory / coral design system; do not add blue as a primary color. Keep the UI responsive and approachable. Implement authorization on the Express API, not only in React. Respect the role scopes and complaint lifecycle. Update the README when adding setup steps or API routes. Before finishing, check JSX/JavaScript syntax and explain any tests that could not be run.

## Safe iteration loop

1. Describe the user problem and expected behavior.
2. Ask the AI to identify the affected frontend component and API route before editing.
3. Implement one workflow at a time.
4. Test it with at least two different demo roles.
5. Check that an unauthorized role cannot call the API directly.
6. Update the README and this context file if architecture or behavior changes.
