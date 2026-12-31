---
'@hotshoe/create': patch
---

Stop the scaffolded RuoYi user page from removing a user's roles and posts. RuoYi replaces both with the ones in the payload, and the page sent the list row, which has neither: changing a nickname removed them all. Projects created earlier need the `detail` function from the RuoYi guide in their `api.ts`.

The page also asks for a password when creating a user. RuoYi accepts one without, who then cannot sign in.

New projects also get a `.gitignore`, so `.env.local` and `node_modules` stay out of git; `--force` keeps an existing one.
