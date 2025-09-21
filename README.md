# Live Polling System - Backend

A real-time polling system backend built with Express.js, Socket.IO, and MongoDB.

## Features

- Real-time polling with Socket.IO
- Teacher and Student role management
- MongoDB data persistence
- Poll history tracking
- Student management (join/remove)
- Configurable poll time limits
- Input validation and sanitization
- Rate limiting and basic security

## Tech Stack

- **Backend Framework**: Express.js
- **Real-time Communication**: Socket.IO
- **Database**: MongoDB with Mongoose
- **Validation**: Joi
- **Security**: Helmet, CORS
- **Logging**: Morgan

## Project Structure

```
backend/
├── src/
│   ├── controllers/          # Request handlers
│   │   ├── pollController.js
│   │   ├── studentController.js
│   │   └── historyController.js
│   ├── models/              # MongoDB schemas
│   │   ├── Poll.js
│   │   ├── Student.js
│   │   └── PollHistory.js
│   ├── routes/              # API routes
│   │   ├── pollRoutes.js
│   │   ├── studentRoutes.js
│   │   └── historyRoutes.js
│   ├── middleware/          # Custom middleware
│   │   ├── auth.js
│   │   └── validation.js
│   ├── services/            # Business logic
│   │   ├── pollService.js
│   │   └── socketService.js
│   ├── config/              # Configuration files
│   │   ├── database.js
│   │   └── socket.js
│   ├── utils/               # Helper functions
│   │   └── helpers.js
│   └── app.js               # Express app setup
├── server.js                # Server entry point
├── package.json
├── .env                     # Environment variables
└── README.md
```

## Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd live-polling-backend
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Setup environment variables**

   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start MongoDB**
   Make sure MongoDB is running on your system

5. **Run the server**

   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

## Environment Variables

| Variable      | Description                  | Default                                  |
| ------------- | ---------------------------- | ---------------------------------------- |
| `MONGODB_URI` | MongoDB connection string    | `mongodb://localhost:27017/live_polling` |
| `PORT`        | Server port                  | `5000`                                   |
| `CLIENT_URL`  | Frontend URL for CORS        | `http://localhost:3000`                  |
| `TEACHER_KEY` | Simple auth key for teachers | `teacher_secret_key`                     |
| `NODE_ENV`    | Environment mode             | `development`                            |

## API Endpoints

### Polls

- `POST /api/polls` - Create a new poll
- `GET /api/polls/current` - Get current active poll
- `POST /api/polls/answer` - Submit answer to poll
- `GET /api/polls/:pollId/results` - Get poll results
- `POST /api/polls/end` - End current poll

### Students

- `POST /api/students/register` - Register a new student
- `GET /api/students` - Get all connected students
- `GET /api/students/socket/:socketId` - Get student by socket ID
- `DELETE /api/students/:studentId` - Remove a student
- `PATCH /api/students/:socketId/connection` - Update connection status

### History

- `GET /api/history` - Get poll history (with pagination)
- `GET /api/history/:pollId` - Get specific poll from history
- `DELETE /api/history/:pollId` - Delete poll from history
- `GET /api/history/stats/overview` - Get poll statistics

## Socket.IO Events

### Teacher Events

- `join-teacher` - Join as teacher
- `create-poll` - Create a new poll
- `remove-student` - Remove a student
- `get-poll-history` - Get poll history

### Student Events

- `join-student` - Join as student
- `submit-answer` - Submit poll answer

### Broadcasted Events

- `new-poll` - New poll created
- `poll-results-update` - Live poll results
- `poll-completed` - Poll finished
- `students-update` - Student list updated
- `student-removed` - Student was removed

## Data Models

### Poll

```javascript
{
  question: String,
  options: [{ text: String, votes: Number, voters: [String] }],
  timeLimit: Number,
  isActive: Boolean,
  isCompleted: Boolean,
  startedAt: Date,
  endedAt: Date,
  totalStudents: Number,
  answeredStudents: Number
}
```

### Student

```javascript
{
  name: String,
  socketId: String,
  isConnected: Boolean,
  hasAnswered: Boolean,
  currentAnswer: {
    pollId: ObjectId,
    optionIndex: Number,
    answeredAt: Date
  }
}
```

### PollHistory

```javascript
{
  question: String,
  options: [{ text: String, votes: Number, percentage: Number }],
  totalParticipants: Number,
  totalVotes: Number,
  timeLimit: Number,
  startedAt: Date,
  endedAt: Date,
  duration: Number
}
```

## Development

### Running Tests

```bash
npm test
```

### Code Formatting

```bash
npm run lint
```

### Database Seeding

```bash
npm run seed
```

## Security Features

- Input validation with Joi
- Rate limiting
- CORS protection
- Basic authentication for teachers
- SQL injection prevention (MongoDB)
- XSS protection

## Performance Considerations

- Connection pooling for MongoDB
- Efficient Socket.IO room management
- Memory management for active sessions
- Automatic cleanup of disconnected users

## Deployment

### Using Docker

```bash
docker build -t live-polling-backend .
docker run -p 5000:5000 live-polling-backend
```

### Using PM2

```bash
pm2 start server.js --name "polling-backend"
```

## Troubleshooting

### Common Issues

1. **MongoDB Connection Failed**

   - Ensure MongoDB is running
   - Check connection string in .env

2. **Socket.IO CORS Error**

   - Verify CLIENT_URL in .env matches frontend URL
   - Check CORS configuration

3. **Students Not Connecting**
   - Check WebSocket support
   - Verify firewall settings

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Submit a pull request

## License

MIT License
