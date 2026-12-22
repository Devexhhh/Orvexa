import type { ComponentType } from "react";
import {
    ChatsCircleIcon,
    ChatTextIcon,
    DiamondsFourIcon,
    FilmReelIcon,
    GitBranchIcon,
    IconProps,
    PaletteIcon,
    WaveformIcon,
} from "@phosphor-icons/react";

//
// What the Guide teaches, one topic per page. Steps are things to do in
// order; tips are things worth knowing.
//

export type GuideTopic = {
    id: string;
    Icon: ComponentType<IconProps>;
    name: string;
    // One line under the topic's name
    lead: string;
    about: string;
    steps: { title: string; body: string }[];
    tips?: string[];
};

export const GUIDE_TOPICS: GuideTopic[] = [
    {
        id: "chats",
        Icon: ChatsCircleIcon,
        name: "Chats and groups",
        lead: "Start talking to people.",
        about: "Your conversations are on the left, newest first. Each one shows its last message and how many you haven't read.",
        steps: [
            {
                title: "Start a chat",
                body: "Press the pencil button next to Chats and choose New chat, then pick a person. For several people, choose New group, give it a name and add them.",
            },
            {
                title: "Find a conversation",
                body: "Type in the search box above your chats, or use All, Unread and Groups to narrow the list.",
            },
            {
                title: "Manage a group",
                body: "Open the group and press Group info. Whoever made the group can rename it, add people and remove them. Anyone can leave.",
            },
            {
                title: "Keep notes for yourself",
                body: "Saved messages is a private chat only you can see. Use it for notes, links and files, or save other people's messages there.",
            },
        ],
        tips: [
            "The bell shows what you missed while you were away.",
            "A green dot means someone is online. Otherwise you'll see when they were last seen.",
        ],
    },
    {
        id: "messages",
        Icon: ChatTextIcon,
        name: "Messages",
        lead: "Reply, react, edit and find things.",
        about: "Hover over a message, or tap it on a phone, to see what you can do with it.",
        steps: [
            {
                title: "Send text, emoji or a file",
                body: "Write in the box at the bottom. The smiley adds emoji and the paperclip attaches a photo or file, which you can check before it goes.",
            },
            {
                title: "Reply to a message",
                body: "Press Reply, or on a phone or tablet swipe the message to the right. Your answer shows the message it's replying to.",
            },
            {
                title: "React, edit or delete",
                body: "Add a reaction with the smiley. Your own messages can be edited or deleted. A deleted message can also be cleared from your own view with Delete for me.",
            },
            {
                title: "Copy or forward",
                body: "Open a message's More menu (the three dots) to copy its text, or forward it to up to ten chats at once. Forwarded messages are marked Forwarded.",
            },
            {
                title: "Search inside a chat",
                body: "Press the magnifying glass or Ctrl+F (Cmd+F on a Mac). On a phone it's in the header's More menu. Enter and Shift+Enter move between matches.",
            },
        ],
        tips: [
            "The bookmark on a message saves it to Saved messages. Press it again to remove it.",
            "You'll see when people are typing, and Seen once everyone has read your message.",
        ],
    },
    {
        id: "drifts",
        Icon: GitBranchIcon,
        name: "Drifts",
        lead: "Take a side topic somewhere else.",
        about: "A Drift is a small side conversation that starts from one message. The main chat stays on track while the Drift goes deeper. Everyone in the room can join it.",
        steps: [
            {
                title: "Start a Drift",
                body: "Open a message's More menu (the three dots) and choose Start a Drift. Give it a short name, like \"Backend architecture\".",
            },
            {
                title: "Talk inside it",
                body: "The Drift opens beside the chat with its own messages. A thread line under the original message shows how many messages it has.",
            },
            {
                title: "Bring the result back",
                body: "When something in the Drift matters to everyone, open that message's More menu and choose Return to source. It appears in the main chat, marked as coming from the Drift.",
            },
            {
                title: "Settle it",
                body: "Once the topic is done, press Settle. A settled Drift stays readable, and whoever started it can reopen it.",
            },
        ],
        tips: ["The branch button in the chat header lists every Drift in the room."],
    },
    {
        id: "relics",
        Icon: DiamondsFourIcon,
        name: "Relics",
        lead: "Keep what matters from a chat.",
        about: "A Relic gathers messages into something that lasts: a memory, a decision, a plan, a collection, a quote or a milestone. It points to the messages rather than copying them.",
        steps: [
            {
                title: "Make a Relic",
                body: "Open a message's More menu and choose Make a Relic, or press New Relic on the shelf under the header. Pick a kind and give it a name.",
            },
            {
                title: "Add more messages",
                body: "Drag a message by its grip (the six dots) onto a Relic on the shelf. You can also use Add to a Relic in the message's menu.",
            },
            {
                title: "Decide together",
                body: "A Decision has a question and options. Everyone votes, and anyone can confirm the outcome, which closes the vote and records who confirmed it.",
            },
            {
                title: "Plan, then remember",
                body: "A Plan has a date, a place, tasks and who's in. When it has happened, choose It happened: keep it as a Memory and it becomes a Memory.",
            },
        ],
        tips: [
            "Every Relic keeps a history of who did what.",
            "Archive a Relic to take it off the shelf without losing it.",
        ],
    },
    {
        id: "pulse",
        Icon: WaveformIcon,
        name: "Pulse",
        lead: "Feel how the room is doing.",
        about: "The pulse is the room's mood: quiet, active, collaborative, focused or celebratory. It comes from what happens in the room, like messages, Drifts and decisions, and never from watching anyone.",
        steps: [
            {
                title: "Read the mood",
                body: "The chip in the chat header shows the current mood. Press it to see what that mood means.",
            },
            {
                title: "Share how you are",
                body: "In the same menu, pick Present, Energized or Quiet. Others see your signal for three hours, or until you choose No signal.",
            },
            {
                title: "Watch it move",
                body: "Behind the messages, soft lights show who's here and ripple when something happens. Diamonds mark the room's Relics.",
            },
        ],
        tips: ["If the moving background distracts you, turn off Show the pulse behind messages in the pulse menu."],
    },
    {
        id: "replay",
        Icon: FilmReelIcon,
        name: "Replay",
        lead: "Watch the room's story.",
        about: "Replay turns a room's history into short chapters: how it began, who joined, the busy days, Drifts, decisions and Relics.",
        steps: [
            {
                title: "Start it",
                body: "Press the film reel in the chat header. Where the header is narrow, as on a phone, it's in the More menu (the three dots).",
            },
            {
                title: "Move through it",
                body: "It plays on its own. Use the arrows or the ← and → keys to step, Space to pause, and Esc to leave.",
            },
            {
                title: "Name the chapters",
                body: "Chapter names are chosen from what happened. Anyone in the room can rename a chapter, and everyone sees the new name.",
            },
            {
                title: "Go back to a moment",
                body: "Press Open it on a moment to jump to that message, Drift or Relic.",
            },
        ],
    },
    {
        id: "yours",
        Icon: PaletteIcon,
        name: "Make it yours",
        lead: "Colours, light and your profile.",
        about: "Orvexa looks the way you like on every device you sign in to.",
        steps: [
            {
                title: "Pick a colour",
                body: "The palette button on the left changes the accent colour: crimson, blue, teal, violet or grey.",
            },
            {
                title: "Switch light and dark",
                body: "The sun and moon button switches between light and dark.",
            },
            {
                title: "Edit your profile",
                body: "Press your picture at the bottom left and choose Account to change your name or photo.",
            },
        ],
    },
];
