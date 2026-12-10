package com.smartblood.algorithms;

import java.util.NoSuchElementException;

/**
 * Custom generic FIFO Queue implemented using a singly-linked list.
 * Used to enqueue and dispatch incoming emergency blood requests in order.
 *
 * Time Complexity:
 * - enqueue: O(1)
 * - dequeue: O(1)
 * - peek:    O(1)
 * Space Complexity: O(N) where N is queued requests.
 */
public class CustomRequestQueue<T> {

    private static final class Node<T> {
        private final T value;
        private Node<T> next;

        private Node(T value) {
            this.value = value;
        }
    }

    private Node<T> head;
    private Node<T> tail;
    private int size;

    public synchronized void enqueue(T item) {
        if (item == null) {
            throw new IllegalArgumentException("Queue item cannot be null");
        }
        Node<T> node = new Node<>(item);
        if (tail == null) {
            head = node;
            tail = node;
        } else {
            tail.next = node;
            tail = node;
        }
        size++;
    }

    public synchronized T dequeue() {
        if (head == null) {
            throw new NoSuchElementException("Request queue is empty");
        }
        T value = head.value;
        head = head.next;
        if (head == null) {
            tail = null;
        }
        size--;
        return value;
    }

    public synchronized T peek() {
        if (head == null) {
            return null;
        }
        return head.value;
    }

    public synchronized boolean isEmpty() {
        return size == 0;
    }

    public synchronized int size() {
        return size;
    }
}
