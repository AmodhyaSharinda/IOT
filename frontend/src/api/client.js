import axios from 'axios';
import { io } from 'socket.io-client';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5051';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_BASE_URL;

export const api = axios.create({ baseURL: API_BASE_URL });
export const socket = io(SOCKET_URL, { autoConnect: true });
