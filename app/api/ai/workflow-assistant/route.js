/**
 * AI Workflow Assistant API
 * Converts plain English descriptions into visual workflow definitions
 */

import { Anthropic } from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { verifyToken } from '@/utils/auth';

const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
});

const SYSTEM_PROMPT = `You are a workflow assistant that helps users create automation workflows. 
When a user describes what they want to automate in plain English, you convert it into a structured workflow definition.

Available node types:
- trigger: Starts the workflow (form submission, email received, schedule, webhook)
- action: Performs an operation (send email, update spreadsheet, create task, send notification)
- condition: Conditional branching (if/then logic)

Available integrations:
- Email (send/receive)
- Google Sheets (add row, update row)
- Slack (send message)
- Forms (submission trigger)
- Tasks (create, update)
- Calendar (create event)

Respond in this JSON format:
{
  "message": "A friendly explanation of the workflow you created",
  "workflow": {
    "nodes": [
      {
        "id": "node-1",
        "type": "trigger|action|condition",
        "data": {
          "icon": "emoji",
          "label": "Short description",
          "description": "Detailed description",
          "triggerType": "form_submitted|email_received|schedule",
          "actionType": "send_email|add_to_sheet|slack_notification|create_task",
          "config": {}
        },
        "position": { "x": number, "y": number }
      }
    ],
    "edges": [
      {
        "id": "edge-1",
        "source": "node-1",
        "target": "node-2"
      }
    ]
  }
}

Guidelines:
1. Start with a trigger node at position {x: 150, y: 100}
2. Add action nodes vertically below (increase y by 150 for each node)
3. Connect nodes sequentially
4. Use appropriate icons (emojis)
5. Keep labels concise and clear
6. Only use integrations and actions from the available list above`;

export async function POST(request) {
    try {
        // Verify authentication
        const authHeader = request.headers.get('authorization');
        if (!authHeader) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const token = authHeader.replace('Bearer ', '');
        const user = await verifyToken(token);
        if (!user) {
            return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
        }

        const { message } = await request.json();

        if (!message || typeof message !== 'string') {
            return NextResponse.json({ error: 'Message is required' }, { status: 400 });
        }

        // Call Anthropic API
        const response = await anthropic.messages.create({
            model: 'claude-3-5-sonnet-20241022',
            max_tokens: 2048,
            messages: [
                {
                    role: 'user',
                    content: message,
                },
            ],
            system: SYSTEM_PROMPT,
        });

        const content = response.content[0].text;

        // Try to parse JSON response
        let parsedResponse;
        try {
            // Extract JSON from the response (in case there's extra text)
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                parsedResponse = JSON.parse(jsonMatch[0]);
            } else {
                parsedResponse = JSON.parse(content);
            }
        } catch (parseError) {
            // If parsing fails, return a helpful message without workflow
            return NextResponse.json({
                message: content,
                workflow: null,
            });
        }

        return NextResponse.json(parsedResponse);
    } catch (error) {
        console.error('AI Workflow Assistant error:', error);
        return NextResponse.json(
            {
                error: 'Failed to process request',
                details: error.message,
            },
            { status: 500 }
        );
    }
}
