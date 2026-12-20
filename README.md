# Twitter Username History Checker

A sleek Next.js application to check Twitter/X users' historical usernames and current profile data.

## Features

- 🔍 **Real-time user lookup** - Get current Twitter profile data including followers, bio, verification status
- 📊 **Historical username tracking** - View past usernames (when available)
- ⚡ **Fast autocomplete** - Smart suggestions as you type
- 🎨 **Clean UI** - Modern, responsive design
- 🔒 **Server-side API keys** - Secure environment variable handling

## Tech Stack

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Optional X lookup** - Current profile data
- **Memory.lol** - Historical username data

## Setup

1. Clone the repository:
```bash
git clone git@github.com:oxnr/twitter-checker.git
cd twitter-checker
```

2. Install dependencies:
```bash
yarn install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```

4. Optional current-profile enrichment: [TwitterAPI.io](https://twitterapi.io/)
   has retired its API. To use a compatible `/twitter/user/info` endpoint, set
   `X_PROFILE_ORIGIN` (trusted HTTPS origin without a path) and `X_PROFILE_KEY`
   (issued by that service) in `.env.local`. Restart Next after changes.
   Removing both restores the old `TWITTER_API_IO_KEY` lookup, which returns
   410. Username history uses a separate source.

5. Run the development server:
```bash
yarn dev
```

Visit [http://localhost:3000](http://localhost:3000) to use the app.

## API Endpoints

- `GET /api/search?username=USERNAME` - Search for user with historical data
- `GET /api/twitter-user?username=USERNAME` - Get current user profile
- `GET /api/autocomplete?q=QUERY` - Get username suggestions

## Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Connect repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

Keep both profile variables server-side. Each autocomplete request and
profile lookup may be charged, including lookups triggered while typing.
Check the selected service's limits before enabling it. A compatibility
placeholder such as `canDm: false` is not evidence of account permissions.

Run `node --test tests/profile.test.mjs` on Node 24 to check the routes offline.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License