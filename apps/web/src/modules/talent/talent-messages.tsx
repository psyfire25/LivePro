"use client";

import { useState } from "react";
import type { MessageThread } from "./types";

interface TalentMessagesProps {
    threads: MessageThread[];
    onSendMessage?: (threadId: string, message: string) => void;
}

export function TalentMessages({ threads, onSendMessage }: TalentMessagesProps) {
    const [selectedThread, setSelectedThread] = useState<MessageThread | null>(null);
    const [messageText, setMessageText] = useState("");

    const handleSend = () => {
        if (selectedThread && messageText.trim() && onSendMessage) {
            onSendMessage(selectedThread.id, messageText);
            setMessageText("");
        }
    };

    return (
        <div className="grid md:grid-cols-3 gap-6 h-[600px]">
            {/* Thread List */}
            <div className="space-y-3 overflow-y-auto">
                <h2 className="text-2xl font-bold mb-4">Messages</h2>
                {threads.length === 0 ? (
                    <div className="lp-card p-6 text-center">
                        <p className="text-4xl mb-2">📭</p>
                        <p className="text-gray-600 dark:text-gray-400">No messages yet</p>
                    </div>
                ) : (
                    threads.map((thread) => (
                        <div
                            key={thread.id}
                            onClick={() => setSelectedThread(thread)}
                            className={`lp-card p-4 cursor-pointer transition-all ${selectedThread?.id === thread.id
                                    ? 'ring-2 ring-purple-500 bg-purple-50 dark:bg-purple-950/30'
                                    : 'hover:shadow-md'
                                }`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h4 className="font-semibold text-sm">{thread.subject}</h4>
                                {thread.unreadCount > 0 && (
                                    <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                        {thread.unreadCount}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-gray-600 dark:text-gray-400">
                                {thread.participants.find(p => p.role === 'manager')?.name || 'Management'}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                                {new Date(thread.lastMessageAt).toLocaleDateString()}
                            </p>
                        </div>
                    ))
                )}
            </div>

            {/* Message View */}
            <div className="md:col-span-2 lp-card p-6 flex flex-col">
                {selectedThread ? (
                    <>
                        <div className="border-b border-gray-200 dark:border-gray-800 pb-4 mb-4">
                            <h3 className="text-xl font-bold">{selectedThread.subject}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                                Conversation with {selectedThread.participants.find(p => p.role === 'manager')?.name}
                            </p>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto space-y-4 mb-4">
                            {selectedThread.messages.map((message) => {
                                const isFromMe = message.fromUserId === 'current-talent-id'; // Replace with actual user ID
                                return (
                                    <div
                                        key={message.id}
                                        className={`flex ${isFromMe ? 'justify-end' : 'justify-start'}`}
                                    >
                                        <div
                                            className={`max-w-[70%] rounded-lg p-3 ${isFromMe
                                                    ? 'bg-purple-600 text-white'
                                                    : 'bg-gray-100 dark:bg-gray-800'
                                                }`}
                                        >
                                            <p className="text-sm font-medium mb-1">
                                                {message.fromUserName}
                                            </p>
                                            <p className="text-sm">{message.body}</p>
                                            <p
                                                className={`text-xs mt-2 ${isFromMe ? 'text-purple-200' : 'text-gray-500'
                                                    }`}
                                            >
                                                {new Date(message.createdAt).toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Message Input */}
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={messageText}
                                onChange={(e) => setMessageText(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                                placeholder="Type your message..."
                                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            />
                            <button
                                onClick={handleSend}
                                disabled={!messageText.trim()}
                                className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md transition-colors"
                            >
                                Send
                            </button>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-gray-500">
                        <div className="text-center">
                            <p className="text-6xl mb-4">💬</p>
                            <p>Select a conversation to view messages</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
