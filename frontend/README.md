# Postbox frontend

The Postbox web app: sign-in, workspace setup, the blog, leads, developer docs and settings. It
is a single-page app that talks to the Postbox API with a session cookie.

Built with Vite, React 19, TypeScript, TanStack Router and Query, React Hook Form with Zod,
Tailwind CSS 4 and shadcn/ui. The post editor uses TipTap 3, dnd-kit and Base UI's combobox.

## Run it

```sh
pnpm install
cp .env.example .env
pnpm dev
```

Start the API first, on http://localhost:8000. The app opens on http://localhost:5173, and that
address must be in the API's `CORS_ALLOWED_ORIGINS`, or the browser blocks every request.
`pnpm preview` uses http://localhost:4173, so add that too if you need it.

| Command       | What it does                              |
| ------------- | ----------------------------------------- |
| `pnpm dev`    | Runs the app and reloads on changes       |
| `pnpm build`  | Builds to `dist/` and checks the types    |
| `pnpm lint`   | Runs ESLint. A warning fails it           |
| `pnpm test`   | Runs the tests once                       |
| `pnpm verify` | Build, lint and test. Run before you push |

## Settings

| Variable            | Default                        | Meaning                                     |
| ------------------- | ------------------------------ | ------------------------------------------- |
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | The API's address, with no slash at the end |

Vite puts it into the code at build time, so set it in Vercel before you deploy. The API must
list the app's address in `CORS_ALLOWED_ORIGINS`.

## Where things are

- `src/routes` has one file per URL. A route checks who may open it, reads its search
  parameters and names the page. `src/routeTree.gen.ts` is generated from these files.
- `src/features` has the screens and their API calls, by subject.
- `src/features/auth/guards.ts` decides who may open what. Everything it knows comes from
  `GET /workspaces/admission`.
- `src/lib/api.ts` is the only way to the API. It sends the cookie and turns errors into
  `ApiError`. A 401 anywhere but `/auth/` sends the person to sign in.
- `src/features/shell` is the frame around every signed-in screen: the sidebar, and on phones
  the top bar, its menu and the bottom bar.
- `src/features/fields` has the field types, the form that defines a field and the controls that
  fill one in. Lead fields and collections both use it.
- `src/features/publishing` has what testimonials and collection entries share: the states, the
  row menu and saving a dragged order.
- `src/components/page.tsx` has the page frame and header that every screen starts with.
- `src/components/ui` has the shadcn/ui components, without the parts the app does not use. Some
  have small edits, so do not let the shadcn CLI overwrite them.
- `src/styles.css` has the theme. Colors live there and nowhere else. The app is light only.
- `src/test` has a mock API and `renderApp(url)`, which opens the whole app with its guards.

## The post editor

A post is a list of blocks, and each text block has a TipTap editor of its own.

- `src/features/blog/post-draft.ts` holds the post being written and its undo history. Text,
  fields and blocks share that one history, so TipTap's own is switched off.
- `src/features/blog/prose.ts` puts every document in one shape. The API and TipTap write links
  differently, and a link that skips this step is lost on the next save.
- Unsaved writing is kept in `localStorage`, by workspace, person and post. The editor offers it
  the next time the post opens. Saving or deleting the post clears it.

### Images and the storage bucket

The browser uploads images straight to the R2 bucket, so the bucket's CORS rule must allow `PUT`
from this app's address.

Allow `GET` too. The API has no way to change an image's alt text, so the editor stores the
picture again with the new text when the post or the collection entry is saved. For a picture
from an earlier visit it has to read the file back first. Without `GET`, the rest of a post is
saved, and the editor asks for the same file again. An entry is not saved until the picture can
be read.
