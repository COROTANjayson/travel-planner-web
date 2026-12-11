// Run with: node scripts/check-auth.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createLoader, isAutoLoaded } from "./lib/load.mjs";
const loadModule = createRequire(import.meta.url);

let auth = {};
let profile = {};
let pathname = "/trips";
const calls = [];
class ApiError extends Error {}
const mocks = {
  "@auth0/auth0-react": {
    useAuth0: () => ({
      ...auth,
      loginWithRedirect: async (options) => calls.push(options),
      logout: async () => calls.push("logout"),
    }),
  },
  "@tanstack/react-query": {
    useQuery: () => profile,
    useQueryClient: () => ({ clear: () => calls.push("clear") }),
  },
  "@/components/ui/button": {
    Button: ({ children, onClick, disabled, "aria-label": ariaLabel }) =>
      React.createElement(
        "button",
        { onClick, disabled, "aria-label": ariaLabel },
        children,
      ),
  },
  "@/lib/api": { ApiError, useApi: () => () => {} },
  "@/lib/profile": {
    useUpdateProfile: () => ({
      isPending: false,
      mutateAsync: async () => {},
    }),
  },
  "@/components/ui/popover": Object.fromEntries(
    ["Popover", "PopoverContent", "PopoverTitle", "PopoverTrigger"].map(
      (key) => [
        key,
        ({ children }) => React.createElement("div", null, children),
      ],
    ),
  ),
  "@/components/shared/trip-dialog": {
    TripDialog: ({ children, trigger }) =>
      React.createElement("section", null, trigger, children),
  },
  "next/navigation": { usePathname: () => pathname },
  react: { ...React, useState: () => [undefined, () => {}] },
};
const context = {
  exports: createLoader()(
    "src/components/features/account/auth-panel.tsx",
    mocks,
    {
      window: {
        location: {
          origin: "http://localhost:3000",
          pathname: "/trips/13",
          search: "?activity=37",
          hash: "#day-2",
        },
      },
    },
  ),
};
const panel = () => context.exports.AuthPanel({});
const html = () => renderToStaticMarkup(panel());
function buttons(node) {
  if (!node || typeof node !== "object") return [];
  if (isAutoLoaded(node.type)) return buttons(node.type(node.props));
  return [
    ...(node.props?.onClick ? [node] : []),
    ...React.Children.toArray(node.props?.children).flatMap(buttons),
  ];
}

async function checkSessionRecovery() {
  const effects = [];
  const slots = [];
  let slot = 0;
  let session = { isLoading: true, isAuthenticated: false };
  let rejectRedirect = false;
  let alert;
  const redirects = [];
  const document = { cookie: "auth0.test-client.is.authenticated=true" };
  const context = {
    exports: {},
    document,
    window: {
      location: { pathname: "/trips/7", search: "?day=2", hash: "#itinerary" },
    },
    process: {
      env: {
        NEXT_PUBLIC_AUTH0_DOMAIN: "example.auth0.com",
        NEXT_PUBLIC_AUTH0_CLIENT_ID: "test-client",
        NEXT_PUBLIC_AUTH0_AUDIENCE: "test-api",
      },
    },
    require: (id) =>
      ({
        react: {
          ...React,
          useState: (initial) => {
            const index = slot++;
            if (!(index in slots))
              slots[index] =
                typeof initial === "function" ? initial() : initial;
            return [
              slots[index],
              (value) => {
                slots[index] = value;
              },
            ];
          },
          useRef: (initial) => (slots[slot++] ??= { current: initial }),
          useEffect: (effect) => effects.push(effect),
        },
        "@auth0/auth0-react": {
          Auth0Provider: ({ children }) => children,
          useAuth0: () => ({
            ...session,
            loginWithRedirect: async (options) => {
              redirects.push(options);
              if (rejectRedirect) throw new Error("Network unavailable");
            },
          }),
        },
        "@tanstack/react-query": {
          QueryClient: class {},
          QueryClientProvider: ({ children }) => children,
        },
        "next/navigation": { useRouter: () => ({ replace() {} }) },
      })[id] || loadModule(id),
  };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("src/app/providers.tsx", "utf8"), {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText,
    context,
  );
  function render(node) {
    if (!node || typeof node !== "object") return;
    if (typeof node.type === "function") render(node.type(node.props));
    else {
      if (node.props?.role === "alert") alert = node.props.children;
      React.Children.forEach(node.props?.children, render);
    }
  }
  async function update(next) {
    session = next;
    slot = 0;
    render(context.exports.Providers({ children: "Trip content" }));
    for (const effect of effects.splice(0)) effect();
    await Promise.resolve();
  }
  await update(session);
  assert.equal(redirects.length, 0, "Wait for Auth0's initial session check");
  // The SDK clears its cookie when iframe authentication fails with login_required.
  document.cookie = "";
  await update({ isLoading: false, isAuthenticated: false });
  assert.equal(
    redirects.length,
    1,
    "A reload with an existing session must recover when silent authentication fails",
  );
  assert.equal(redirects[0].appState.returnTo, "/trips/7?day=2#itinerary");
  await update({ isLoading: false, isAuthenticated: false });
  assert.equal(
    redirects.length,
    1,
    "Do not repeatedly redirect during rerenders",
  );
  for (const [cookie, state] of [
    ["", { isLoading: false, isAuthenticated: false }],
    [
      "auth0.other-client.is.authenticated=true",
      { isLoading: false, isAuthenticated: false },
    ],
    [
      "auth0.test-client.is.authenticated=true",
      { isLoading: false, isAuthenticated: true },
    ],
    [
      "auth0.test-client.is.authenticated=true",
      {
        isLoading: false,
        isAuthenticated: false,
        error: new Error("Callback failed"),
      },
    ],
  ]) {
    slots.length = 0;
    redirects.length = 0;
    document.cookie = cookie;
    await update(state);
    assert.equal(
      redirects.length,
      0,
      "Leave visitors, restored sessions, and callback errors alone",
    );
    await update({ isLoading: false, isAuthenticated: false });
    assert.equal(
      redirects.length,
      0,
      "Logging out or rerendering must not start recovery",
    );
  }
  slots.length = 0;
  redirects.length = 0;
  document.cookie = "auth0.test-client.is.authenticated=true";
  rejectRedirect = true;
  await update({ isLoading: false, isAuthenticated: false });
  await update({ isLoading: false, isAuthenticated: false });
  assert.match(alert, /Unable to restore your session.*Log in/);
  assert.equal(
    redirects.length,
    1,
    "A failed redirect must offer manual login without looping",
  );

  slots.length = 0;
  redirects.length = 0;
  delete context.document;
  await update({ isLoading: false, isAuthenticated: false });
  assert.equal(
    redirects.length,
    0,
    "Server rendering must work without browser APIs",
  );
}

(async () => {
  await checkSessionRecovery();
  const { AuthMessage } = createLoader()(
    "src/components/features/landing/auth-message.tsx",
    mocks,
  );
  auth = { isLoading: true, isAuthenticated: false };
  assert.equal(renderToStaticMarkup(React.createElement(AuthMessage)), "");
  auth = { isLoading: false, isAuthenticated: false };
  assert.match(
    renderToStaticMarkup(React.createElement(AuthMessage)),
    /Sign in to save your plans/,
  );
  auth = { isLoading: false, isAuthenticated: true };
  assert.match(
    renderToStaticMarkup(React.createElement(AuthMessage)),
    /Create a trip to save your plans/,
  );
  auth = { isLoading: true };
  assert.match(html(), /Checking session/);
  auth = { isAuthenticated: false };
  assert.match(html(), /Log in/);
  assert.match(html(), /Sign up/);
  const loginButtons = buttons(panel());
  await loginButtons[0].props.onClick();
  await loginButtons[1].props.onClick();
  assert.equal(calls[0].authorizationParams, undefined);
  assert.equal(calls[0].appState.returnTo, "/trips/13?activity=37#day-2");
  assert.equal(calls[1].authorizationParams.screen_hint, "signup");
  auth = { isAuthenticated: true };
  profile = { isPending: true };
  assert.match(html(), /Loading your profile/);
  assert.match(html(), /Log out/);
  profile = { isError: true, error: new ApiError("Access denied") };
  assert.match(html(), /Access denied/);
  assert.match(html(), /Try again/);
  assert.match(html(), /Log out/);
  profile = { data: { display_name: "Alex", email: "alex@example.com" } };
  assert.match(html(), /Alex/);
  assert.match(html(), /alex@example.com/);
  assert.match(html(), /href="\/profile"/);
  assert.match(html(), /View profile/);
  assert.equal(
    (html().match(/href="\/profile"/g) || []).length,
    1,
    "The account identity is the single profile link",
  );
  profile = {
    data: {
      display_name: "traveler.with.a.long.address@example.com",
      email: "traveler.with.a.long.address@example.com",
    },
  };
  assert.equal(
    (html().match(/>traveler\.with\.a\.long\.address@example\.com</g) || [])
      .length,
    1,
    "An email used as a display name is only shown once in the account menu",
  );
  profile = { data: { display_name: "Alex", email: "alex@example.com" } };
  assert.doesNotMatch(html(), /Display name|type="file"/);
  assert.doesNotMatch(html(), /Remove photo|<img/);
  profile = {
    data: {
      display_name: "Alex",
      email: null,
      avatar_url: "https://ik.imagekit.io/demo/avatars/a.jpg",
    },
  };
  assert.match(
    html(),
    /<img[^>]*src="https:\/\/ik\.imagekit\.io\/demo\/avatars\/a\.jpg"/,
  );
  assert.doesNotMatch(html(), /Remove photo/);
  profile = { data: { display_name: "Alex", email: "alex@example.com" } };
  assert.doesNotMatch(html(), /Sign up/);
  await buttons(panel())[0].props.onClick();
  assert.deepEqual(calls.slice(-2), ["clear", "logout"]);
  profile = { data: { display_name: "  ", email: null } };
  assert.match(html(), /Traveler/);
  const mobileHtml = renderToStaticMarkup(
    context.exports.AuthPanel({ mobile: true }),
  );
  assert.match(mobileHtml, /aria-label="Mobile navigation"/);
  assert.match(
    mobileHtml,
    /<a(?=[^>]*href="\/trips")(?=[^>]*aria-current="page")/,
  );
  assert.match(mobileHtml, /href="\/invitations"/);
  assert.match(mobileHtml, />Trips<|>Trips<\//);
  assert.match(mobileHtml, />Invitations<|>Invitations<\//);
  assert.match(mobileHtml, />Account<\//);
  for (const [path, activeHref] of [
    ["/trips/new", "/trips"],
    ["/trips/7", "/trips"],
    ["/invitations", "/invitations"],
  ]) {
    pathname = path;
    const mobile = renderToStaticMarkup(
      context.exports.AuthPanel({ mobile: true }),
    );
    assert.equal(
      (mobile.match(/aria-current="page"/g) || []).length,
      1,
      "Only the current destination is selected",
    );
    assert.match(
      mobile,
      new RegExp(`<a(?=[^>]*href="${activeHref}")(?=[^>]*aria-current="page")`),
    );
    assert.match(
      mobile,
      /<button type="button" class="mobile-nav-item[^"]*"/,
      "Account remains a sheet trigger rather than a navigation link",
    );
  }
  pathname = "/profile";
  const profileNav = renderToStaticMarkup(
    context.exports.AuthPanel({ mobile: true }),
  );
  assert.equal((profileNav.match(/aria-current="page"/g) || []).length, 1);
  assert.match(
    profileNav,
    /<button(?=[^>]*aria-current="page")(?=[^>]*class="mobile-nav-item)/,
    "Profile keeps Account selected in mobile navigation",
  );
  auth = { isLoading: true };
  assert.equal(context.exports.AuthPanel({ sidebar: true }), null);
  assert.equal(context.exports.AuthPanel({ mobile: true }), null);
  auth = { isAuthenticated: false };
  assert.equal(context.exports.AuthPanel({ sidebar: true }), null);
  assert.equal(context.exports.AuthPanel({ mobile: true }), null);
  auth = { isAuthenticated: true };
  pathname = "/invitations";
  const sidebarHtml = renderToStaticMarkup(
    context.exports.AuthPanel({ sidebar: true }),
  );
  assert.match(sidebarHtml, /aria-label="Workspace navigation"/);
  assert.match(sidebarHtml, /Create a trip/);
  assert.match(
    sidebarHtml,
    /<a(?=[^>]*href="\/invitations")(?=[^>]*aria-current="page")/,
  );
  assert.match(sidebarHtml, /Your account/);

  // Issue #4: decoder errors are a version mismatch, not user input to show verbatim.
  const apiFor = (status, error) =>
    createLoader()(
      "src/lib/api.ts",
      {
        "@auth0/auth0-react": {
          useAuth0: () => ({ getAccessTokenSilently: async () => "t" }),
        },
        "@tanstack/react-query": { useQueryClient: () => ({}) },
        react: { useCallback: (fn) => fn },
      },
      {
        Headers,
        fetch: async () => new Response(JSON.stringify({ error }), { status }),
      },
    ).useApi();
  await assert.rejects(
    apiFor(
      400,
      "invalid input: body must be a valid JSON object with supported fields (maximum 1 MiB)",
    )("/api"),
    { message: "This page is out of date. Refresh and try again." },
  );
  // API prefixes are dropped and the sentence is capitalized for people.
  await assert.rejects(apiFor(400, "invalid input: name is required")("/api"), {
    message: "Name is required",
  });
  await assert.rejects(
    apiFor(409, 'conflict: "Dinner" on Oct 1 would fall outside')("/api"),
    {
      message: '"Dinner" on Oct 1 would fall outside',
      // Callers can read extra conflict details, such as the affected activities.
      body: { error: 'conflict: "Dinner" on Oct 1 would fall outside' },
    },
  );
  // 503 messages are written for people; other server errors stay generic.
  await assert.rejects(
    apiFor(503, "Profile photo upload is not configured.")("/api"),
    { message: "Profile photo upload is not configured." },
  );
  await assert.rejects(apiFor(500, "secret database detail")("/api"), {
    message: "Something went wrong. Please try again.",
  });

  // Profile: name → PATCH, photo → shrunk JPEG PUT, null → DELETE; bad files never upload.
  const sent = [];
  const invalidated = [];
  const cached = [];
  const canvas = {};
  const photoGlobals = {
    FormData,
    createImageBitmap: async (file) => {
      if (file.name === "broken.heic") throw new Error("decode failed");
      return { width: 2048, height: 1024, close() {} };
    },
    document: {
      createElement: () =>
        Object.assign(canvas, {
          getContext: () => ({ fillRect() {}, drawImage() {} }),
          toBlob: (done, type, quality) =>
            done(new Blob(["jpeg"], { type: `${type};q=${quality}` })),
        }),
    },
  };
  const profileMutation = createLoader()(
    "src/lib/profile.ts",
    {
      "@/lib/api": {
        useApi: () => async (path, init) => {
          sent.push({ path, ...init });
          return { id: 1 };
        },
      },
      "@tanstack/react-query": {
        useMutation: (options) => options,
        useQueryClient: () => ({
          setQueryData: (key, value) => cached.push([key, value]),
          invalidateQueries: ({ queryKey }) => invalidated.push(queryKey[0]),
        }),
      },
    },
    photoGlobals,
  ).useUpdateProfile();
  const runProfile = async (input) => {
    const user = await profileMutation.mutationFn(input);
    profileMutation.onSuccess(user, input);
  };
  await runProfile({ display_name: "Mina" });
  assert.equal(sent[0].method, "PATCH");
  assert.equal(sent[0].body, '{"display_name":"Mina"}');
  assert.deepEqual(invalidated, ["trip", "invitations"]);
  assert.equal(JSON.stringify(cached[0]), '[["me"],{"id":1}]');
  const photo = new File(["png"], "me.png", { type: "image/png" });
  await runProfile({ photo });
  assert.equal(sent[1].path, "/api/v1/me/avatar");
  assert.equal(sent[1].method, "PUT");
  const uploaded = sent[1].body.get("photo");
  assert.equal(uploaded.name, "avatar.jpg");
  assert.equal(uploaded.type, "image/jpeg;q=0.85");
  assert.deepEqual([canvas.width, canvas.height], [512, 256]);
  assert.equal(invalidated.length, 2, "a photo change refetches nothing");
  await runProfile({ photo: null });
  assert.equal(sent[2].method, "DELETE");
  await assert.rejects(
    profileMutation.mutationFn({
      photo: new File(["x"], "broken.heic", { type: "image/heic" }),
    }),
    { message: "Choose a JPEG, PNG, GIF or WebP image." },
  );
  assert.equal(sent.length, 3, "rejected photos were sent");
  // Profile editing lives on its own route; blank names and failed saves are recoverable.
  const edits = [];
  const feedback = [];
  let failSave = true;
  const profilePage = createLoader()(
    "src/components/features/account/profile-page.tsx",
    {
      ...mocks,
      react: {
        ...React,
        useRef: () => ({ current: null }),
        useState: () => [undefined, (value) => feedback.push(value)],
      },
      "@/lib/profile": {
        useUpdateProfile: () => ({
          isPending: false,
          mutateAsync: async (input) => {
            edits.push(input);
            if (failSave) throw new Error("Upload unavailable. Try again.");
          },
        }),
      },
    },
    {
      FormData: class {
        constructor(form) {
          this.form = form;
        }
        get() {
          return this.form.name;
        }
      },
      Error,
    },
  ).ProfilePage;
  profile = { data: { display_name: "Alex", email: "alex@example.com" } };
  const pageMarkup = renderToStaticMarkup(React.createElement(profilePage));
  assert.match(pageMarkup, /Your profile/);
  assert.match(pageMarkup, /Upload photo/);
  assert.match(pageMarkup, /Save changes/);
  assert.doesNotMatch(pageMarkup, /Remove photo/);
  const editorNode = React.Children.toArray(profilePage().props.children).at(
    -1,
  );
  const editor = editorNode.type(editorNode.props);
  const nameForm = React.Children.toArray(editor.props.children).find(
    (child) => child.type === "form",
  );
  const submit = async (name) => {
    nameForm.props.onSubmit({ preventDefault() {}, currentTarget: { name } });
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  await submit("   ");
  assert.equal(edits.length, 0);
  assert.ok(feedback.includes("Enter a display name."));
  await submit(" Mina ");
  assert.equal(edits[0].display_name, "Mina");
  assert.ok(feedback.includes("Upload unavailable. Try again."));
  failSave = false;
  await submit(" Mina ");
  assert.equal(edits.length, 2);
  assert.ok(feedback.includes("Display name saved."));
  profile.data.avatar_url = "https://ik.imagekit.io/demo/avatars/a.jpg";
  assert.match(
    renderToStaticMarkup(React.createElement(profilePage)),
    /Remove photo/,
  );
  const photoEditor = editorNode.type({ user: profile.data });
  const removePhoto = buttons(photoEditor).find(
    (node) => node.props["aria-label"] === "Remove photo",
  );
  removePhoto.props.onClick();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(edits.at(-1).photo, null);
  assert.ok(
    feedback.includes("photo"),
    "Photo feedback uses the photo section",
  );
  assert.ok(feedback.includes("Profile photo removed."));
  console.log("Auth states and login/logout actions passed.");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
