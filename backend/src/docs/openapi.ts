export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EventCraft Event Ticket Booking API',
    version: '1.0.0',
    description:
      'RESTful API for EventCraft Event Ticket Booking System built with TDD, SOLID repository abstractions, PostgreSQL / disk-backed SQLite persistence, and transactional booking guarantees.',
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        summary: 'Health check',
        responses: {
          '200': { description: 'Service and database healthy' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        summary: 'Register a new standard user',
        responses: {
          '201': { description: 'User registered with JWT' },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already exists' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Authenticate user and issue JWT',
        responses: {
          '200': { description: 'Authenticated with JWT' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Current user profile' } },
      },
    },
    '/api/events': {
      get: {
        summary: 'List upcoming events',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Upcoming events list' } },
      },
      post: {
        summary: 'Create a new event (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Event created' },
          '403': { description: 'Admin privileges required' },
          '409': { description: 'Duplicate eventCode' },
        },
      },
    },
    '/api/events/search': {
      get: {
        summary: 'Search events by name, venue, category, date range, or price range',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Matching events list' } },
      },
    },
    '/api/events/{id}': {
      get: {
        summary: 'Get single event details',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Event details' }, '404': { description: 'Not found' } },
      },
      put: {
        summary: 'Update an event (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Event updated' } },
      },
      delete: {
        summary: 'Delete an event (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Event deleted' } },
      },
    },
    '/api/events/{id}/book': {
      post: {
        summary: 'Book tickets atomically for an upcoming event',
        security: [{ bearerAuth: [] }],
        responses: {
          '201': { description: 'Booking confirmed with snapshot totalPrice' },
          '400': { description: 'Invalid ticket count or past event' },
          '409': { description: 'Insufficient seats available' },
        },
      },
    },
    '/api/events/{id}/add-seats': {
      post: {
        summary: 'Add seats to an event (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'Seats added' } },
      },
    },
    '/api/bookings/me': {
      get: {
        summary: 'View logged-in user bookings',
        security: [{ bearerAuth: [] }],
        responses: { '200': { description: 'User booking history' } },
      },
    },
    '/api/bookings/{id}/cancel': {
      post: {
        summary: 'Cancel a confirmed booking before event starts (Owner only)',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': { description: 'Booking cancelled and seats restored' },
          '403': { description: 'Forbidden for non-owner' },
          '409': { description: 'Already cancelled' },
        },
      },
    },
  },
} as const;
