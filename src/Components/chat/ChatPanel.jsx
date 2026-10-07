import React, { useState } from "react";
import ChatInbox from "./ChatInbox";
import ChatThread from "./ChatThread";
import "./Chat.css";

const ChatPanel = ({ role, currentId }) => {
  const [selectedThread, setSelectedThread] = useState(null);
  const [inboxRefreshToken, setInboxRefreshToken] = useState(0);

  const providerId =
    role === "provider" ? currentId : selectedThread?.provider_id;
  const userId = role === "user" ? currentId : selectedThread?.user_id;

  const handleThreadDeleted = () => {
    setSelectedThread(null);
    setInboxRefreshToken((value) => value + 1);
  };

  return (
    <div
      className={`nb-chat-panel ${selectedThread ? "nb-chat-panel-has-selection" : ""}`}
    >
      <div className="nb-chat-panel-inbox-col">
        <ChatInbox
          role={role}
          currentId={currentId}
          selectedPartnerId={selectedThread?.partner_id}
          onSelectThread={setSelectedThread}
          refreshToken={inboxRefreshToken}
        />
      </div>

      <div className="nb-chat-panel-thread-col">
        {selectedThread ? (
          <ChatThread
            providerId={providerId}
            userId={userId}
            viewerRole={role}
            partnerName={selectedThread.partner_name}
            partnerImage={selectedThread.partner_image}
            onClose={() => setSelectedThread(null)}
            onDeleted={handleThreadDeleted}
          />
        ) : (
          <div className="nb-chat-thread nb-chat-empty-state">
            <p>Select a conversation to start chatting.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPanel;
