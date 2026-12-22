import { type RouteConfig, layout, route } from "@react-router/dev/routes";

export default [
    layout('routes/main/layout.tsx', [
        route('main', "routes/main/page.tsx"),
        route('main/account', "routes/main/account/page.tsx"),
        route('main/account/login', "routes/main/account/login/page.tsx"),
        route('main/account/username', "routes/main/account/username/page.tsx"),
        route('main/account/password', "routes/main/account/password/page.tsx"),
        route('main/account/refresh-login', "routes/main/account/refresh-login/page.tsx"),
        route('main/game', "routes/main/game/page.tsx"),
        route('main/library', "routes/main/library/page.tsx"),
        route('main/settings', "routes/main/settings/page.tsx"),
    ]),

    layout('routes/updater/layout.tsx', [
        route('updater/ask', "routes/updater/ask/page.tsx"),
        route('updater/launching', "routes/updater/launching/page.tsx"),
        route('updater/updating', "routes/updater/updating/page.tsx"),
    ])
] satisfies RouteConfig;
