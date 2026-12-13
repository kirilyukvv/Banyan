import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Privacy · Banyan",
  description: "What Banyan stores, where, and how to have it removed.",
};

const CONTACT = "https://github.com/kirilyukvv";

type Section = { title: string; items: string[] };

const english: Section[] = [
  {
    title: "What Banyan stores",
    items: [
      "Your account: your email address and, if you sign in with a password, that password in hashed form. If you sign in with Google, Banyan receives your name, email address and profile picture from Google and nothing else.",
      "The family trees you create or are invited to: names, dates, places, notes, photos and how people are related.",
      "In each tree you are a member of: the name you are shown under, and which entries you made and when.",
      "In your browser only: your language, theme and which tree you had open.",
    ],
  },
  {
    title: "Where it is kept",
    items: [
      "Accounts and trees are stored in a Supabase database, and photos in Supabase file storage that only people with access to the tree can open. The site itself is served by GitHub Pages.",
      "When you search for a city, the letters you type are sent to the Open-Meteo geocoding service to find it.",
      "Banyan has no advertising and no analytics, and does not sell or share your data.",
    ],
  },
  {
    title: "Who can see a tree",
    items: [
      "Only the people you invite with a link. The owner of a tree can see the email addresses of those who have access to it, and can remove them.",
      "The names of members are visible to everyone with access to the tree: each fact shows the name of the member who entered it. A member's name starts as the name of their Google account, or the part of their email before the \"@\", and they can change it in the tree. Email addresses are visible to the owner only.",
    ],
  },
  {
    title: "Removing your data",
    items: [
      "You can delete people from a tree at any time. To have a tree or your account deleted, write to the site's owner.",
    ],
  },
];

const russian: Section[] = [
  {
    title: "Что хранит Banyan",
    items: [
      "Ваш аккаунт: адрес электронной почты и, если вы входите по паролю, пароль в хешированном виде. При входе через Google Banyan получает от Google ваше имя, адрес почты и фото профиля, и ничего больше.",
      "Семейные древа, которые вы создали или в которые вас пригласили: имена, даты, места, заметки, фотографии и родственные связи.",
      "В каждом древе, где вы участник: имя, под которым вы показаны, и какие записи вы внесли и когда.",
      "Только в вашем браузере: язык, тему и последнее открытое древо.",
    ],
  },
  {
    title: "Где это хранится",
    items: [
      "Аккаунты и древа хранятся в базе данных Supabase, а фотографии — в файловом хранилище Supabase, доступном только тем, у кого есть доступ к древу. Сам сайт размещён на GitHub Pages.",
      "Когда вы ищете город, введённые буквы отправляются в службу геокодирования Open-Meteo.",
      "В Banyan нет рекламы и аналитики; ваши данные не продаются и не передаются.",
    ],
  },
  {
    title: "Кто видит древо",
    items: [
      "Только те, кого вы пригласили по ссылке. Владелец древа видит адреса почты тех, у кого есть доступ, и может его отозвать.",
      "Имена участников видны всем, у кого есть доступ к древу: у каждого сведения показано имя участника, который его внёс. Сначала это имя аккаунта Google или часть адреса почты до знака «@»; участник может изменить его в древе. Адреса почты видны только владельцу.",
    ],
  },
  {
    title: "Удаление данных",
    items: [
      "Людей из древа можно удалить в любой момент. Чтобы удалить древо или аккаунт, напишите владельцу сайта.",
    ],
  },
];

function Policy({
  lang,
  title,
  sections,
  contact,
}: {
  lang: string;
  title: string;
  sections: Section[];
  contact: string;
}) {
  return (
    <article lang={lang} className="flex flex-col gap-5">
      <h2 className="font-heading text-xl font-semibold tracking-tight">
        {title}
      </h2>
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-2">
          <h3 className="font-medium">{section.title}</h3>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-sm">
        <a href={CONTACT} className="text-primary underline underline-offset-4">
          {contact}
        </a>
      </p>
    </article>
  );
}

/** What the site stores and where. Google asks for this page before sign-in with Google is allowed. */
export default function PrivacyPage() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <main className="mx-auto flex max-w-2xl flex-col gap-10 p-6">
        <div className="flex flex-col items-start gap-3">
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Banyan
          </Link>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Privacy
          </h1>
        </div>
        <Policy
          lang="en"
          title="Privacy policy"
          sections={english}
          contact="Contact the site's owner on GitHub"
        />
        <Policy
          lang="ru"
          title="Политика конфиденциальности"
          sections={russian}
          contact="Связаться с владельцем сайта на GitHub"
        />
      </main>
    </div>
  );
}
