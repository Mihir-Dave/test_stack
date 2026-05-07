import React, { useEffect, useState, useRef } from 'react';
import {
  Box, Flex, Text, Button, VStack, HStack, Avatar, Divider, Input, 
  Textarea, Badge, useToast, IconButton, Menu, MenuButton, MenuList, 
  MenuItem, Icon, useDisclosure, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalFooter, ModalBody, ModalCloseButton, FormControl, FormLabel
} from '@chakra-ui/react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { 
  getConversation, addMessage, interveneInConversation, 
  releaseIntervention, getTemplates 
} from '../api';
import { FiSend, FiFileText, FiArrowLeft, FiUnlock, FiMic, FiMicOff } from 'react-icons/fi';

const ConversationView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { conversations, updateConversation } = useAppData();
  const toast = useToast();
  
  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [messageText, setMessageText] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [templates, setTemplates] = useState([]);
  const [isReleasing, setIsReleasing] = useState(false);

  // Template Variables Modal State
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [variableValues, setVariableValues] = useState({});

  // Speech Recognition State
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    // Initialize Web Speech API
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      
      recognitionRef.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setMessageText(prev => prev + (prev ? ' ' : '') + transcript);
      };
      
      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
        toast({ title: "Speech recognition failed", status: "error" });
      };
      
      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, [toast]);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.start();
        setIsListening(true);
      } else {
        toast({ title: "Speech recognition not supported in this browser", status: "warning" });
      }
    }
  };

  useEffect(() => {
    const loadConv = async () => {
      try {
        const data = await getConversation(id);
        setConversation(data);
      } catch (err) {
        toast({ title: "Error loading conversation", status: "error" });
      } finally {
        setLoading(false);
      }
    };
    loadConv();
  }, [id, toast]);

  useEffect(() => {
    const liveConv = conversations.find(c => c.id === id);
    if (liveConv && liveConv.messages?.length !== conversation?.messages?.length) {
      setConversation(liveConv);
    }
  }, [conversations, id, conversation]);

  useEffect(() => {
    const loadTemplates = async () => {
      try {
        const data = await getTemplates();
        setTemplates(data);
      } catch (err) {
        console.error("Failed to load templates", err);
      }
    };
    loadTemplates();
  }, []);

  if (loading) return <Text p={8} textAlign="center">Loading conversation...</Text>;
  if (!conversation) return <Text p={8} textAlign="center">Conversation not found</Text>;

  const isIntervened = conversation.humanIntervention?.occurred;

  const handleIntervene = async () => {
    try {
      await interveneInConversation(id, 'supervisor-default', 'Manual takeover from UI');
      setConversation({ 
        ...conversation, 
        humanIntervention: { occurred: true, supervisorId: 'supervisor-default' },
        status: 'escalated'
      });
      updateConversation(id, { status: 'escalated', humanIntervention: { occurred: true } });
      toast({ title: "Intervention successful", status: "success" });
    } catch (err) {
      toast({ title: "Failed to intervene", status: "error" });
    }
  };

  const handleSendMessage = async () => {
    if (!messageText.trim()) return;
    try {
      const newMsg = await addMessage(id, { sender: 'supervisor', text: messageText });
      const updatedMessages = [...conversation.messages, newMsg];
      setConversation({ ...conversation, messages: updatedMessages });
      setMessageText('');
    } catch (err) {
      toast({ title: "Failed to send message", status: "error" });
    }
  };

  const handleRelease = async () => {
    try {
      await releaseIntervention(id, releaseNotes);
      setConversation({ 
        ...conversation, 
        humanIntervention: { occurred: false },
        status: 'active'
      });
      updateConversation(id, { status: 'active', humanIntervention: { occurred: false } });
      setIsReleasing(false);
      setReleaseNotes('');
      toast({ title: "Control returned to Agent", status: "info" });
    } catch (err) {
      toast({ title: "Failed to release", status: "error" });
    }
  };

  const handleTemplateSelect = (template) => {
    if (template.variables && template.variables.length > 0) {
      setSelectedTemplate(template);
      setVariableValues({});
      onOpen();
    } else {
      setMessageText(template.content);
    }
  };

  const applyTemplateWithVariables = () => {
    if (!selectedTemplate) return;
    let finalContent = selectedTemplate.content;
    selectedTemplate.variables.forEach(v => {
      const regex = new RegExp(`{{\\s*${v}\\s*}}`, 'g');
      finalContent = finalContent.replace(regex, variableValues[v] || '');
    });
    setMessageText(finalContent);
    onClose();
  };

  return (
    <Box p={6} bg="gray.50" minH="calc(100vh - 64px)">
      <Flex justify="space-between" align="center" mb={6}>
        <HStack spacing={4}>
          <IconButton icon={<FiArrowLeft />} onClick={() => navigate('/')} variant="ghost" />
          <Text fontSize="2xl" fontWeight="bold">Conversation: {id}</Text>
          <Badge colorScheme={conversation.status === 'escalated' ? 'red' : 'green'} fontSize="sm" px={2} py={1} borderRadius="md">
            {conversation.status.toUpperCase()}
          </Badge>
        </HStack>
        {!isIntervened ? (
          <Button colorScheme="red" onClick={handleIntervene}>Take Over (Intervene)</Button>
        ) : (
          <Button leftIcon={<FiUnlock />} colorScheme="orange" onClick={() => setIsReleasing(!isReleasing)}>
            Release Control
          </Button>
        )}
      </Flex>

      <Flex gap={6} h="calc(100vh - 180px)" direction={{ base: 'column', lg: 'row' }}>
        {/* Main Chat Area */}
        <Flex flex="2" direction="column" bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
          <Box flex="1" p={6} overflowY="auto" bg="gray.50">
            <VStack spacing={4} align="stretch">
              {conversation.messages.map((msg, idx) => (
                <Flex key={idx} justify={msg.sender === 'customer' ? 'flex-start' : 'flex-end'}>
                  <Box 
                    maxW="70%" 
                    bg={msg.sender === 'customer' ? 'white' : msg.sender === 'supervisor' ? 'red.500' : 'blue.500'} 
                    color={msg.sender === 'customer' ? 'gray.800' : 'white'}
                    p={4} 
                    borderRadius="2xl" 
                    borderTopLeftRadius={msg.sender === 'customer' ? 'sm' : '2xl'}
                    borderTopRightRadius={msg.sender !== 'customer' ? 'sm' : '2xl'}
                    boxShadow="sm"
                  >
                    <Text fontSize="xs" fontWeight="bold" mb={1} opacity={0.8} textTransform="capitalize">
                      {msg.sender}
                    </Text>
                    <Text>{msg.text}</Text>
                  </Box>
                </Flex>
              ))}
            </VStack>
          </Box>
          
          {isIntervened && (
            <Box p={4} borderTop="1px solid" borderColor="gray.200" bg="white">
              {isReleasing ? (
                <VStack align="stretch" spacing={3}>
                  <Text fontWeight="medium" color="orange.600">Release Control to AI</Text>
                  <Textarea 
                    placeholder="Add notes for the AI agent..." 
                    value={releaseNotes}
                    onChange={(e) => setReleaseNotes(e.target.value)}
                  />
                  <HStack justify="flex-end">
                    <Button variant="ghost" onClick={() => setIsReleasing(false)}>Cancel</Button>
                    <Button colorScheme="orange" onClick={handleRelease}>Confirm Release</Button>
                  </HStack>
                </VStack>
              ) : (
                <VStack spacing={3}>
                  <HStack w="full" justify="space-between">
                    <Menu>
                      <MenuButton as={Button} size="sm" variant="outline" leftIcon={<FiFileText />}>
                        Templates
                      </MenuButton>
                      <MenuList>
                        {templates.length === 0 ? <MenuItem>No templates found</MenuItem> : null}
                        {templates.map(t => (
                          <MenuItem key={t.id} onClick={() => handleTemplateSelect(t)}>
                            {t.name}
                          </MenuItem>
                        ))}
                      </MenuList>
                    </Menu>
                  </HStack>
                  <HStack w="full">
                    <Input 
                      placeholder="Type a message or use voice..." 
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                    />
                    <IconButton 
                      colorScheme={isListening ? "red" : "gray"}
                      icon={isListening ? <FiMicOff /> : <FiMic />} 
                      onClick={toggleListening}
                      aria-label="Voice Input"
                    />
                    <IconButton 
                      colorScheme="red" 
                      icon={<FiSend />} 
                      onClick={handleSendMessage}
                      aria-label="Send Message"
                    />
                  </HStack>
                </VStack>
              )}
            </Box>
          )}
        </Flex>

        {/* Sidebar Info */}
        <VStack flex="1" spacing={6} align="stretch" minW="300px">
          <Box bg="white" borderRadius="xl" boxShadow="sm" p={6}>
            <Text fontSize="lg" fontWeight="bold" mb={4}>Customer Info</Text>
            <HStack>
              <Avatar name={conversation.customer.name} size="lg" />
              <Box ml={3}>
                <Text fontWeight="bold" fontSize="md">{conversation.customer.name}</Text>
                <Text color="gray.500" fontSize="sm">ID: {conversation.customer.id}</Text>
              </Box>
            </HStack>
            <Divider my={4} />
            <Text fontSize="sm" fontWeight="bold" color="gray.500" mb={2}>TAGS</Text>
            <Flex wrap="wrap" gap={2}>
              {conversation.tags?.map(tag => (
                <Badge key={tag} colorScheme="blue" borderRadius="full" px={3} py={1}>{tag}</Badge>
              ))}
            </Flex>
          </Box>
          
          <Box bg="white" borderRadius="xl" boxShadow="sm" p={6}>
            <Text fontSize="lg" fontWeight="bold" mb={4}>Agent Info & Metrics</Text>
            <Text mb={2}><Text as="span" fontWeight="bold">Agent:</Text> {conversation.agent.name}</Text>
            <HStack justify="space-between" mb={2}>
              <Text>Response Time</Text>
              <Badge colorScheme={conversation.metrics?.responseTime > 10 ? 'red' : 'green'}>
                {conversation.metrics?.responseTime}s
              </Badge>
            </HStack>
            <HStack justify="space-between" mb={2}>
              <Text>Sentiment</Text>
              <Badge colorScheme={conversation.metrics?.sentiment < 0.3 ? 'red' : 'green'}>
                {conversation.metrics?.sentiment?.toFixed(2)}
              </Badge>
            </HStack>
            <HStack justify="space-between">
              <Text>Confidence</Text>
              <Badge colorScheme="blue">
                {conversation.metrics?.confidenceScore?.toFixed(2)}
              </Badge>
            </HStack>
          </Box>
        </VStack>
      </Flex>

      {/* Template Variables Modal */}
      <Modal isOpen={isOpen} onClose={onClose}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Fill Template Variables</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              {selectedTemplate?.variables?.map(v => (
                <FormControl key={v}>
                  <FormLabel>{v}</FormLabel>
                  <Input 
                    value={variableValues[v] || ''} 
                    onChange={(e) => setVariableValues({...variableValues, [v]: e.target.value})}
                    placeholder={`Enter value for ${v}`}
                  />
                </FormControl>
              ))}
              <Box w="full" p={3} bg="gray.50" borderRadius="md" mt={2}>
                <Text fontSize="sm" fontWeight="bold" mb={1}>Preview:</Text>
                <Text fontSize="sm" color="gray.600">
                  {selectedTemplate?.content?.replace(/{{\s*(.*?)\s*}}/g, (match, p1) => variableValues[p1] || `[${p1}]`)}
                </Text>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
            <Button colorScheme="purple" onClick={applyTemplateWithVariables}>Apply Template</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default ConversationView;
