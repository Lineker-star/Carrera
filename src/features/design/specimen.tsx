"use client";

import { Inbox, Users } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { MatchScore } from "@/components/brand/match-score";
import { ProgressRing } from "@/components/brand/progress-ring";
import { StatCard } from "@/components/brand/stat-card";
import { TrustBadge } from "@/components/brand/trust-badge";
import { VerifiedBadge } from "@/components/brand/verified-badge";
import { Logo } from "@/components/brand/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const palette = [
  "bg-primary text-primary-foreground",
  "bg-secondary text-secondary-foreground",
  "bg-muted text-muted-foreground",
  "bg-accent text-accent-foreground",
  "bg-brand text-brand-foreground",
  "bg-highlight text-highlight-foreground",
  "bg-success text-white",
  "bg-warning text-white",
  "bg-danger text-white",
  "bg-info text-white",
];

/** Everything that renders inline (no portals) so it can be shown per theme. */
export function Specimen() {
  return (
    <div className="space-y-8 bg-background p-6 text-foreground">
      <section className="space-y-3">
        <h3 className="text-lg font-bold">Brand</h3>
        <div className="flex flex-wrap items-center gap-6">
          <Logo />
          <Logo withWordmark={false} />
          <VerifiedBadge />
          <VerifiedBadge iconOnly />
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              "self",
              "endorsement",
              "course",
              "assessment",
              "org_verified",
            ] as const
          ).map((s) => (
            <TrustBadge key={s} source={s} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">Semantic colours</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {palette.map((c) => (
            <div key={c} className={`${c} rounded-lg p-3 text-xs font-medium`}>
              {c.split(" ")[0].replace("bg-", "")}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border bg-background p-3 text-xs">
            background
          </div>
          <div className="rounded-lg border bg-surface p-3 text-xs">
            surface
          </div>
          <div className="rounded-lg border bg-surface-raised p-3 text-xs">
            surface-raised
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">Typography</h3>
        <p className="font-heading text-4xl font-extrabold">Heading 1</p>
        <p className="font-heading text-2xl font-bold">Heading 2</p>
        <p>Body text — Inter 16px. Accents: é è ê ç ô ɛ ɔ ŋ.</p>
        <p className="text-sm text-muted-foreground">Small muted text</p>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">Buttons & badges</h3>
        <div className="flex flex-wrap gap-2">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">Form</h3>
        <div className="grid max-w-sm gap-2">
          <Label htmlFor="demo-name">Full name</Label>
          <Input id="demo-name" placeholder="Amina Ngono" />
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-bold">Data display</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Applications"
            value="12"
            hint="+3 this week"
            icon={Users}
          />
          <StatCard label="Profile" value="72%" hint="Add 2 skills" />
          <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
            <ProgressRing value={64} label="Course progress" />
            <ProgressRing value={100} size={48} strokeWidth={5} label="Done" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <MatchScore score={86} />
          <MatchScore score={58} />
          <MatchScore score={22} />
        </div>
        <Progress value={40} />
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarFallback>AN</AvatarFallback>
          </Avatar>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>
        <Separator />
        <Card>
          <CardHeader>
            <CardTitle>Card title</CardTitle>
            <CardDescription>Card description</CardDescription>
          </CardHeader>
          <CardContent>Card content on a raised surface.</CardContent>
        </Card>
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Overview</TabsTrigger>
            <TabsTrigger value="b">Skills</TabsTrigger>
          </TabsList>
          <TabsContent value="a">Overview panel</TabsContent>
          <TabsContent value="b">Skills panel</TabsContent>
        </Tabs>
        <EmptyState
          icon={Inbox}
          title="No applications yet"
          description="Apply to a job and it will show up here."
          action={<Button>Browse jobs</Button>}
        />
      </section>
    </div>
  );
}
