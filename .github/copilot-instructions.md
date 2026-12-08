# Copilot Instructions

- Read `constitution.md` before planning or implementing any feature.
- Follow the repository's Spec Driven Development workflow and request human approval at its specification and plan gates.
- Use JavaScript and JSX only. Never create TypeScript files or use TypeScript syntax.
- Preserve existing project architecture and behavior. Never silently change an approved architectural decision.
- Do not implement functionality outside an approved specification. Project setup does not authorize feature specifications or e-commerce CRUD functionality.
- Write focused tests for approved required behavior and run the relevant checks.
- Follow the security principles in `constitution.md`; validate backend inputs, handle errors safely, and never trust frontend authorization alone.
- Keep Supabase secrets server-side, never expose `service_role` credentials, and respect RLS.
- Do not create database tables or implement authentication, storage workflows, or business endpoints without explicit approval.
- Existing `Backend/App.js` is CommonJS. Do not migrate its module system without explicit human approval.
