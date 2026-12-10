package com.smartblood.algorithms;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Custom stable MergeSort implementation for ranking donors by suitability score
 * and distance.
 *
 * Time Complexity: O(N log N) worst/average/best case
 * Space Complexity: O(N) auxiliary merge buffer
 */
public final class DonorSorter {

    private DonorSorter() {
    }

    public static <T> List<T> mergeSort(List<T> items, Comparator<T> comparator) {
        if (items == null || items.size() <= 1) {
            return items == null ? new ArrayList<>() : new ArrayList<>(items);
        }
        List<T> copy = new ArrayList<>(items);
        mergeSortRange(copy, 0, copy.size() - 1, comparator);
        return copy;
    }

    private static <T> void mergeSortRange(List<T> list, int left, int right, Comparator<T> comparator) {
        if (left >= right) {
            return;
        }
        int mid = left + (right - left) / 2;
        mergeSortRange(list, left, mid, comparator);
        mergeSortRange(list, mid + 1, right, comparator);
        merge(list, left, mid, right, comparator);
    }

    private static <T> void merge(List<T> list, int left, int mid, int right, Comparator<T> comparator) {
        List<T> leftPart = new ArrayList<>(list.subList(left, mid + 1));
        List<T> rightPart = new ArrayList<>(list.subList(mid + 1, right + 1));

        int i = 0;
        int j = 0;
        int k = left;

        while (i < leftPart.size() && j < rightPart.size()) {
            if (comparator.compare(leftPart.get(i), rightPart.get(j)) <= 0) {
                list.set(k++, leftPart.get(i++));
            } else {
                list.set(k++, rightPart.get(j++));
            }
        }
        while (i < leftPart.size()) {
            list.set(k++, leftPart.get(i++));
        }
        while (j < rightPart.size()) {
            list.set(k++, rightPart.get(j++));
        }
    }
}
