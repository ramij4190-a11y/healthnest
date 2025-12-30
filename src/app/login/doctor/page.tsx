
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Logo } from '@/components/logo';
import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import ReCAPTCHA from 'react-google-recaptcha';

export default function DoctorLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
     if (!recaptchaToken) {
      toast({
        title: 'Error',
        description: 'Please complete the reCAPTCHA.',
        variant: 'destructive',
      });
      return;
    }
    setLoading(true);

    try {
      const q = query(
        collection(db, 'doctor'),
        where('username', '==', username),
        where('password', '==', password)
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        toast({
          title: 'Error',
          description: 'Invalid username or password.',
          variant: 'destructive',
        });
      } else {
        const doctorDoc = querySnapshot.docs[0];
        const doctorId = doctorDoc.id;
        
        localStorage.setItem('loggedInDoctorId', doctorId);

        toast({
          title: 'Success',
          description: 'Login successful!',
        });
        router.push('/doctor/dashboard');
      }
    } catch (error) {
      console.error('Login error:', error);
      toast({
        title: 'Error',
        description: 'An error occurred during login. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900/50 p-4">
      <Card className="mx-auto w-full max-w-sm">
        <CardHeader className="text-center">
          <Link href="/" className="inline-block mb-4">
            <Logo />
          </Link>
          <CardTitle className="text-2xl font-bold">Doctor Login</CardTitle>
          <CardDescription>Use the credentials provided by the admin</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder="benjamin.lee"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
             <div className="flex justify-center">
              <ReCAPTCHA
                sitekey="6LeIxAcpAAAAAM1aZ3r3hU57hJ2p5_ESd8QnE3dd"
                onChange={(token) => setRecaptchaToken(token)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading || !recaptchaToken}>
              {loading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>
          <div className="mt-4 text-center text-sm">
            Are you an admin?{' '}
            <Link href="/login/admin" className="underline text-primary">
              Login here
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
