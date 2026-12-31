export const dynamic = 'force-static';

export function GET() {
  return Response.json({ id: process.env.NEXT_PUBLIC_APP_VERSION });
}
