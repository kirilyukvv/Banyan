"use client";

import { CircleAlertIcon, MailCheckIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { GoogleIcon } from "./GoogleIcon";
import { Logo } from "./Logo";
import { UserMenu } from "./UserMenu";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { fill, useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/data";

export function SignIn({
  onViewSample,
  notice,
}: {
  onViewSample: () => void;
  /** Shown above the form, for someone who came by an invite link. */
  notice?: string;
}) {
  const t = useT();
  const id = useId();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSentTo(null);
    const auth = supabase().auth;
    if (mode === "signIn") {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) {
        setError(
          error.code === "invalid_credentials"
            ? t.wrongCredentials
            : error.code === "email_not_confirmed"
              ? t.emailNotConfirmed
              : error.message,
        );
      }
    } else {
      const { data, error } = await auth.signUp({
        email,
        password,
        // Back to this page, including the path the site is served under.
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (error) setError(error.message);
      // No session yet means the address has to be confirmed first.
      else if (!data.session) setSentTo(email);
    }
    setBusy(false);
  };

  const google = async () => {
    setError(null);
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      // Back to this page, including the path the site is served under.
      options: {
        redirectTo: window.location.origin + window.location.pathname,
      },
    });
    if (error) setError(error.message);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-2">
        <span className="flex items-center gap-1.5 font-heading text-lg font-semibold tracking-tight">
          <Logo className="size-6 shrink-0 text-primary" />
          {t.appName}
        </span>
        <UserMenu />
      </div>
      <main className="flex flex-1 items-center justify-center p-4">
        <div className="flex w-full max-w-sm flex-col gap-4">
          {notice && (
            <Alert>
              <MailCheckIcon />
              <AlertTitle>{notice}</AlertTitle>
            </Alert>
          )}
          <Card>
            <CardHeader>
              <CardTitle>
                <h1>{mode === "signIn" ? t.signInTitle : t.signUpTitle}</h1>
              </CardTitle>
              <CardDescription>{t.signInIntro}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={google}
              >
                <GoogleIcon data-icon="inline-start" />
                {t.withGoogle}
              </Button>
              <div
                role="separator"
                className="my-4 flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"
              >
                {t.orDivider}
              </div>
              <form onSubmit={submit}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor={`${id}-email`}>{t.email}</FieldLabel>
                    <Input
                      id={`${id}-email`}
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`${id}-password`}>
                      {t.password}
                    </FieldLabel>
                    <Input
                      id={`${id}-password`}
                      type="password"
                      autoComplete={
                        mode === "signIn" ? "current-password" : "new-password"
                      }
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    {mode === "signUp" && (
                      <FieldDescription>{t.passwordHint}</FieldDescription>
                    )}
                  </Field>
                  {error && (
                    <Alert variant="destructive">
                      <CircleAlertIcon />
                      <AlertTitle>{t.authFailed}</AlertTitle>
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                  {sentTo && (
                    <Alert>
                      <MailCheckIcon />
                      <AlertTitle>{t.checkEmailTitle}</AlertTitle>
                      <AlertDescription>
                        {fill(t.checkEmail, { email: sentTo })}
                      </AlertDescription>
                    </Alert>
                  )}
                  <Button type="submit" disabled={busy}>
                    {busy && <Spinner data-icon="inline-start" />}
                    {mode === "signIn" ? t.signIn : t.signUp}
                  </Button>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
          <div className="flex flex-col items-center gap-1">
            <Button
              variant="link"
              onClick={() => {
                setMode(mode === "signIn" ? "signUp" : "signIn");
                setError(null);
                setSentTo(null);
              }}
            >
              {mode === "signIn" ? t.toSignUp : t.toSignIn}
            </Button>
            <Button variant="ghost" onClick={onViewSample}>
              {t.viewSample}
            </Button>
            <Link
              href="/privacy"
              className={buttonVariants({ variant: "link", size: "sm" })}
            >
              {t.privacy}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
