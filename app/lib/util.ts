import { message } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";

const requestSigningKey = 'LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUNvd0JRWURLMlZ3QXlFQVJiK1N5c0VQemRYaGN4OWtyMy9rY3NNNURheDZRS1Q0VXZ3bW9PbWd2UHc9Ci0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLQo='

export const openFolder = async (name: string) => {
  try {
    await invoke("open_game_folder", { version: name });
  } catch (e) {
    await message(String(e), {
      title: "Folder not found",
      kind: "error",
    });
  }
};

export const formatEtaSmart = (seconds: number) => {
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600)
    return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h ${m}m`;
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  return `${d}d ${h}h`;
};

export const verifySignature = async (body: string, signature: string) => {
  try {
    const result = await invoke<boolean>("verify_signature", {
      body: body ?? "",
      signature: signature ?? "",
      publicKey: requestSigningKey,
    });
    return Boolean(result);
  } catch {
    return false;
  }
};
