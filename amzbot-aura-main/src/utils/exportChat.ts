interface Message {
  role: "user" | "assistant";
  content: string;
}

export const exportChatAsText = (messages: Message[], filename: string = "chat-history.txt") => {
  const text = messages
    .map((msg) => {
      const role = msg.role === "user" ? "You" : "Amzbot 4.0";
      return `${role}:\n${msg.content}\n\n`;
    })
    .join("");

  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const exportChatAsJSON = (messages: Message[], filename: string = "chat-history.json") => {
  const json = JSON.stringify(messages, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};