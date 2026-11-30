import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/serverAuth';

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ success: false, message: 'No session token found' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || typeof decoded === 'string') {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }

    const userCookie = cookieStore.get('auth_user')?.value;
    let user = null;
    if (userCookie) {
      try {
        user = JSON.parse(userCookie);
      } catch {
        // If user cookie is invalid, return token only
      }
    }

    return NextResponse.json({
      success: true,
      token,
      user: user || { id: decoded.sub, email: (decoded as any).email, role: (decoded as any).role }
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Session verification failed' }, { status: 500 });
  }
}
