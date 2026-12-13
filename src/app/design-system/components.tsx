import {
  BoldIcon,
  CircleAlertIcon,
  InfoIcon,
  ItalicIcon,
  MinusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import { ComboboxDemo } from "./combobox-demo";
import { Demo, Eyebrow, Section } from "./section";
import { ToastDemo } from "./toast-demo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Calendar } from "@/components/ui/calendar";
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const genders = [
  { label: "Female", value: "female" },
  { label: "Male", value: "male" },
  { label: "Other", value: "other" },
  { label: "Unknown", value: "unknown" },
];

const decades = Array.from({ length: 14 }, (_, i) => 1890 + i * 10);

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Eyebrow className="text-sm text-foreground normal-case">{title}</Eyebrow>
      <div className="grid gap-3 md:grid-cols-2">{children}</div>
    </div>
  );
}

export function ComponentGallery() {
  return (
    <Section
      id="components"
      title="Components"
      description={
        <>
          The components live in <code>src/components/ui</code> as plain files
          you can edit. Build screens from these before writing new markup, and
          add another with <code>npx shadcn@latest add</code> when one is
          missing.
        </>
      }
    >
      <Group title="Actions">
        <Demo title="Button: variants">
          <Button>Save</Button>
          <Button variant="secondary">Save draft</Button>
          <Button variant="outline">Cancel</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="destructive">Delete</Button>
          <Button variant="link">Learn more</Button>
        </Demo>
        <Demo title="Button: sizes, icons and states">
          <Button size="xs">Extra small</Button>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button>
            <UserPlusIcon data-icon="inline-start" />
            Add person
          </Button>
          <Button variant="outline" size="icon" aria-label="Edit">
            <PencilIcon />
          </Button>
          <Button disabled>
            <Spinner data-icon="inline-start" />
            Saving…
          </Button>
          <Button variant="outline" disabled>
            Disabled
          </Button>
        </Demo>
        <Demo title="Button group">
          <ButtonGroup>
            <Button variant="outline">Day</Button>
            <Button variant="outline">Year</Button>
            <Button variant="outline">Decade</Button>
          </ButtonGroup>
          <ButtonGroup orientation="vertical">
            <Button variant="outline" size="icon" aria-label="Zoom in">
              <PlusIcon />
            </Button>
            <Button variant="outline" size="icon" aria-label="Zoom out">
              <MinusIcon />
            </Button>
            <Button variant="outline" size="icon" aria-label="Reset view">
              <RotateCcwIcon />
            </Button>
          </ButtonGroup>
        </Demo>
        <Demo title="Toggle and toggle group">
          <Toggle aria-label="Bold" defaultPressed>
            <BoldIcon />
          </Toggle>
          <Toggle variant="outline" aria-label="Italic">
            <ItalicIcon />
          </Toggle>
          <ToggleGroup
            aria-label="Language"
            variant="outline"
            size="sm"
            spacing={0}
            defaultValue={["en"]}
          >
            <ToggleGroupItem value="en">EN</ToggleGroupItem>
            <ToggleGroupItem value="ru">РУ</ToggleGroupItem>
          </ToggleGroup>
        </Demo>
      </Group>

      <Group title="Forms">
        <Demo title="Field, input, select, switch, checkbox, textarea">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="ds-given-name">Given name</FieldLabel>
              <Input id="ds-given-name" defaultValue="Elena" />
            </Field>
            <Field>
              <FieldLabel htmlFor="ds-gender">Gender</FieldLabel>
              <Select items={genders} defaultValue="female">
                <SelectTrigger id="ds-gender" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {genders.map((g) => (
                      <SelectItem key={g.value} value={g.value}>
                        {g.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field orientation="horizontal">
              <Switch id="ds-living" defaultChecked />
              <FieldLabel htmlFor="ds-living">Living</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Checkbox id="ds-approx" />
              <FieldLabel htmlFor="ds-approx">
                The birth date is approximate
              </FieldLabel>
            </Field>
            <Field>
              <FieldLabel htmlFor="ds-notes">Notes</FieldLabel>
              <Textarea
                id="ds-notes"
                placeholder="Where they lived, what they did…"
              />
              <FieldDescription>
                Anyone who can view the tree can read this.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </Demo>
        <div className="flex flex-col gap-3">
          <Demo title="Field: an error">
            <Field data-invalid>
              <FieldLabel htmlFor="ds-birth-year">Birth year</FieldLabel>
              <Input id="ds-birth-year" defaultValue="19266" aria-invalid />
              <FieldError>Enter a year with four digits.</FieldError>
            </Field>
          </Demo>
          <Demo title="Input group">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                placeholder="Search by name"
                aria-label="Search by name"
              />
              <InputGroupAddon align="inline-end">
                <Kbd>/</Kbd>
              </InputGroupAddon>
            </InputGroup>
          </Demo>
          <Demo title="Combobox: typed to filter, with a clear button">
            <ComboboxDemo />
          </Demo>
          <Demo title="Input: disabled">
            <Input
              disabled
              defaultValue="Saratov"
              aria-label="Birth place, disabled"
            />
          </Demo>
        </div>
      </Group>

      <Group title="Navigation">
        <Demo title="Tabs" className="items-start">
          <Tabs defaultValue="timeline" className="w-full">
            <TabsList>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="people">People</TabsTrigger>
            </TabsList>
            <TabsContent value="timeline" className="text-muted-foreground">
              Everyone on one time scale.
            </TabsContent>
            <TabsContent value="people" className="text-muted-foreground">
              Everyone by name.
            </TabsContent>
          </Tabs>
          <Tabs defaultValue="parents" className="w-full">
            <TabsList variant="line">
              <TabsTrigger value="parents">Parents</TabsTrigger>
              <TabsTrigger value="children">Children</TabsTrigger>
              <TabsTrigger value="siblings">Siblings</TabsTrigger>
            </TabsList>
          </Tabs>
        </Demo>
        <Demo title="Dropdown menu">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Person actions"
                />
              }
            >
              <MoreHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-auto min-w-44">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Elena Orlova</DropdownMenuLabel>
                <DropdownMenuItem>
                  <PencilIcon />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <UserPlusIcon />
                  Add a relative
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2Icon />
                Remove from tree
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="text-sm text-muted-foreground">
            Press the button to open the menu.
          </span>
        </Demo>
      </Group>

      <Group title="Showing data">
        <Demo title="Card" className="items-start">
          <Card className="w-full">
            <CardHeader>
              <CardTitle>Elena Mikhailovna Orlova</CardTitle>
              <CardDescription>née Kuznetsova</CardDescription>
              <CardAction>
                <Badge variant="secondary">1926 – 2001</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              Born in Saratov. Taught mathematics for forty years.
            </CardContent>
            <CardFooter className="gap-2">
              <Button size="sm">Open</Button>
              <Button size="sm" variant="outline">
                Edit
              </Button>
            </CardFooter>
          </Card>
        </Demo>
        <Demo title="Item" className="flex-col items-stretch gap-1.5">
          <Item variant="outline" size="sm">
            <ItemMedia>
              <Avatar>
                <AvatarFallback>NO</AvatarFallback>
              </Avatar>
            </ItemMedia>
            <ItemContent>
              <ItemTitle>Nikolai Orlov</ItemTitle>
              <ItemDescription>Partner · 1922 – 1995</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="ghost" size="icon-sm" aria-label="Edit">
                <PencilIcon />
              </Button>
            </ItemActions>
          </Item>
          <Item variant="outline" size="sm">
            <ItemContent>
              <ItemTitle>Sergei Orlov</ItemTitle>
            </ItemContent>
            <span className="text-xs text-muted-foreground tabular-nums">
              1950 – living
            </span>
          </Item>
          <Item variant="muted" size="sm">
            <ItemContent>
              <ItemTitle>Tatiana Orlova</ItemTitle>
            </ItemContent>
            <span className="text-xs text-muted-foreground tabular-nums">
              1954 – 2019
            </span>
          </Item>
        </Demo>
        <Demo title="Badge, avatar, key cap">
          <Badge>Owner</Badge>
          <Badge variant="secondary">Editor</Badge>
          <Badge variant="outline">Viewer</Badge>
          <Badge variant="destructive">Removed</Badge>
          <Separator orientation="vertical" className="h-5" />
          <Avatar>
            <AvatarFallback>EO</AvatarFallback>
          </Avatar>
          <AvatarGroup>
            <Avatar>
              <AvatarFallback>EO</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>NO</AvatarFallback>
            </Avatar>
            <AvatarGroupCount>+3</AvatarGroupCount>
          </AvatarGroup>
          <Separator orientation="vertical" className="h-5" />
          <KbdGroup>
            <Kbd>Shift</Kbd>
            <Kbd>Scroll</Kbd>
          </KbdGroup>
        </Demo>
        <Demo title="Separator, skeleton, scroll area" className="items-start">
          <div className="flex w-full flex-col gap-3">
            <div className="flex items-center gap-3 text-sm">
              <span>Born</span>
              <Separator orientation="vertical" className="h-4" />
              <span>Died</span>
            </div>
            <Separator />
            <div className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
            <ScrollArea className="h-24 rounded-lg border">
              <ul className="p-2 text-sm">
                {decades.map((d) => (
                  <li key={d} className="px-1 py-0.5 tabular-nums">
                    {d}s
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </div>
        </Demo>
        <Demo title="Empty">
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <UsersIcon />
              </EmptyMedia>
              <EmptyTitle>No people yet</EmptyTitle>
              <EmptyDescription>
                Start the tree with yourself or the oldest relative you know.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button>
                <UserPlusIcon data-icon="inline-start" />
                Add person
              </Button>
            </EmptyContent>
          </Empty>
        </Demo>
      </Group>

      <Group title="Feedback">
        <Demo title="Alert" className="flex-col items-stretch">
          <Alert>
            <InfoIcon />
            <AlertTitle>Sample family</AlertTitle>
            <AlertDescription>
              Sign-in and saving are not connected yet.
            </AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>Could not load the tree</AlertTitle>
            <AlertDescription>
              Check your connection and try again.
            </AlertDescription>
          </Alert>
        </Demo>
        <Demo title="Spinner, toast, tooltip">
          <Spinner />
          <ToastDemo />
          <Tooltip>
            <TooltipTrigger
              render={
                <Button variant="outline" size="icon" aria-label="Zoom in" />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>Zoom in</TooltipContent>
          </Tooltip>
        </Demo>
      </Group>

      <Group title="Overlays">
        <Demo title="Dialog and sheet">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>
              Open a dialog
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Remove Elena Orlova?</DialogTitle>
                <DialogDescription>
                  Her links to parents, partners and children are removed too.
                  This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  Cancel
                </DialogClose>
                <DialogClose render={<Button variant="destructive" />}>
                  Remove
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>
              Open a sheet
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Edit person</SheetTitle>
                <SheetDescription>
                  A sheet holds a form or details beside the page.
                </SheetDescription>
              </SheetHeader>
              <div className="px-4">
                <Field>
                  <FieldLabel htmlFor="ds-sheet-surname">Surname</FieldLabel>
                  <Input id="ds-sheet-surname" defaultValue="Orlova" />
                </Field>
              </div>
              <SheetFooter>
                <SheetClose render={<Button />}>Save</SheetClose>
                <SheetClose render={<Button variant="outline" />}>
                  Cancel
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </Demo>
        <Demo title="Popover">
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>
              How is this estimated?
            </PopoverTrigger>
            <PopoverContent>
              <PopoverHeader>
                <PopoverTitle>Estimated dates</PopoverTitle>
                <PopoverDescription>
                  When a birth year is missing, the timeline places the person
                  by their parents, partners and children.
                </PopoverDescription>
              </PopoverHeader>
            </PopoverContent>
          </Popover>
        </Demo>
        <Demo title="Table">
          <div className="w-full rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Born</TableHead>
                  <TableHead>City</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow data-state="selected">
                  <TableCell className="font-medium">Maria Orlova</TableCell>
                  <TableCell>16.04.1962</TableCell>
                  <TableCell>Almaty</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell className="font-medium">Ivan Orlov</TableCell>
                  <TableCell>1895</TableCell>
                  <TableCell>—</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </Demo>
        <Demo title="Slider">
          <Slider
            aria-label="Zoom"
            min={1}
            max={4}
            step={0.01}
            defaultValue={[2]}
            className="max-w-64"
          />
        </Demo>
        <Demo title="Calendar">
          <Calendar
            mode="single"
            captionLayout="dropdown"
            defaultMonth={new Date(1962, 3)}
            selected={new Date(1962, 3, 16)}
            className="rounded-lg border"
          />
        </Demo>
      </Group>
    </Section>
  );
}
